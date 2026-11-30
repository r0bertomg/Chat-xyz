const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const { Server } = require('socket.io');

const app = express();
const servidor = http.createServer(app);
const io = new Server(servidor, { maxHttpBufferSize: 5e6 });

const PORTA = process.env.PORT || 3000;
const ARQUIVO = path.join(__dirname, 'historico.json');
const LIMITE = 100;
const SALAS = ['geral', 'dev', 'design', 'suporte'];
const LIMITE_AVATAR = 200000;
const LIMITE_IMAGEM = 2500000;
const LIMITE_AUDIO = 2500000;

let historico = {};
try {
  historico = JSON.parse(fs.readFileSync(ARQUIVO, 'utf8'));
} catch {
  historico = {};
}
SALAS.forEach((sala) => {
  if (!historico[sala]) historico[sala] = [];
});

const usuarios = new Map();

const salvar = () => fs.writeFile(ARQUIVO, JSON.stringify(historico), () => {});

const listaDaSala = (sala) =>
  [...usuarios.values()]
    .filter((u) => u.sala === sala)
    .map((u) => ({ nome: u.nome, avatar: u.avatar }));

const idPorNome = (nome) => {
  for (const [id, u] of usuarios) {
    if (u.nome.toLowerCase() === nome.toLowerCase()) return id;
  }
  return null;
};

const avatarValido = (avatar) =>
  typeof avatar === 'string' &&
  avatar.length <= LIMITE_AVATAR &&
  /^data:image\/(jpeg|png|webp);base64,/.test(avatar);

const midiaValida = (tipo, midia) => {
  if (typeof midia !== 'string') return false;
  if (tipo === 'imagem') {
    return midia.length <= LIMITE_IMAGEM && /^data:image\/(jpeg|png|webp|gif);base64,/.test(midia);
  }
  if (tipo === 'audio') {
    return midia.length <= LIMITE_AUDIO && midia.startsWith('data:audio/') && midia.includes(';base64,');
  }
  return false;
};

app.use(express.static(path.join(__dirname, 'public')));
app.get('/health', (req, res) => res.send('ok'));

io.on('connection', (socket) => {
  console.log('Usuário conectado');

  socket.on('entrar', (dados, resposta) => {
    const responder = typeof resposta === 'function' ? resposta : () => {};
    const nome = String((dados && dados.nome) || '').trim().slice(0, 20);
    const sala = dados && dados.sala;
    const avatar = avatarValido(dados && dados.avatar) ? dados.avatar : '';

    if (!nome) return responder({ erro: 'Digite seu nome' });
    if (!SALAS.includes(sala)) return responder({ erro: 'Sala inválida' });

    const emUso = [...usuarios.entries()].some(
      ([id, u]) => id !== socket.id && u.nome.toLowerCase() === nome.toLowerCase()
    );
    if (emUso) return responder({ erro: 'Este nome já está em uso' });

    const anterior = usuarios.get(socket.id);
    if (anterior) {
      socket.leave(anterior.sala);
      usuarios.delete(socket.id);
      socket.to(anterior.sala).emit('aviso', `${anterior.nome} saiu da sala`);
      io.to(anterior.sala).emit('usuarios', listaDaSala(anterior.sala));
    }

    usuarios.set(socket.id, { nome, sala, avatar });
    socket.join(sala);

    responder({ ok: true, nome, sala, salas: SALAS, historico: historico[sala] });
    socket.to(sala).emit('aviso', `${nome} entrou na sala`);
    io.to(sala).emit('usuarios', listaDaSala(sala));
  });

  socket.on('avatar', (avatar, resposta) => {
    const responder = typeof resposta === 'function' ? resposta : () => {};
    const usuario = usuarios.get(socket.id);
    if (!usuario) return responder({ erro: 'Entre em uma sala primeiro' });
    if (!avatarValido(avatar)) return responder({ erro: 'Foto de perfil inválida ou muito grande' });
    usuario.avatar = avatar;
    io.to(usuario.sala).emit('usuarios', listaDaSala(usuario.sala));
    responder({ ok: true });
  });

  socket.on('chat message', (dados, resposta) => {
    const responder = typeof resposta === 'function' ? resposta : () => {};
    const usuario = usuarios.get(socket.id);
    if (!usuario) return responder({ erro: 'Entre em uma sala primeiro' });

    const tipo = ['texto', 'imagem', 'audio'].includes(dados && dados.tipo) ? dados.tipo : 'texto';
    const para = String((dados && dados.para) || '').trim();
    const base = { nome: usuario.nome, hora: Date.now(), tipo };

    if (tipo === 'texto') {
      const mensagem = String((dados && dados.mensagem) || '').trim().slice(0, 500);
      if (!mensagem) return responder({ erro: 'Digite uma mensagem' });
      base.mensagem = mensagem;
    } else {
      if (!midiaValida(tipo, dados.midia)) {
        return responder({ erro: 'Arquivo inválido ou muito grande' });
      }
      base.midia = dados.midia;
    }

    if (para) {
      const destino = idPorNome(para);
      if (!destino) return responder({ erro: 'Usuário não encontrado' });
      const privada = { ...base, para: usuarios.get(destino).nome, privada: true };
      io.to(destino).emit('chat message', privada);
      if (destino !== socket.id) socket.emit('chat message', privada);
      return responder({ ok: true });
    }

    if (tipo === 'texto') {
      historico[usuario.sala].push(base);
      if (historico[usuario.sala].length > LIMITE) historico[usuario.sala].shift();
      salvar();
    }
    io.to(usuario.sala).emit('chat message', base);
    responder({ ok: true });
  });

  socket.on('disconnect', () => {
    console.log('Usuário desconectado');
    const usuario = usuarios.get(socket.id);
    if (!usuario) return;
    usuarios.delete(socket.id);
    io.to(usuario.sala).emit('aviso', `${usuario.nome} saiu do chat`);
    io.to(usuario.sala).emit('usuarios', listaDaSala(usuario.sala));
  });
});

servidor.listen(PORTA, () => {
  console.log(`Servidor rodando na porta ${PORTA} - Link http://localhost:${PORTA}`);
});
