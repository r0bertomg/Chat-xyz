const socket = io();

const $ = (id) => document.getElementById(id);
const formEntrada = $('entrada');
const formEnvio = $('envio');
const nomeInput = $('nome');
const salaSelect = $('sala');
const destinoSelect = $('destino');
const mensagemInput = $('mensagem');
const botaoEnviar = $('enviar');
const botaoEntrar = $('entrar');
const botaoFoto = $('btn-foto');
const botaoAudio = $('btn-audio');
const botaoCancelar = $('cancelar-audio');
const tempoBox = $('tempo');
const fotoInput = $('foto');
const fotoPerfilInput = $('foto-perfil');
const mensagens = $('mensagens');
const statusBox = $('status');
const statusTexto = $('status-texto');
const meuAvatarBox = $('meu-avatar');
const erroBox = $('erro');
const lightbox = $('lightbox');
const lightboxImg = lightbox.querySelector('img');

const avatares = new Map();
const placeholderPadrao = mensagemInput.placeholder;

let eu = '';
let salaAtual = '';
let temporizador;
let meuAvatar = '';
try {
  meuAvatar = localStorage.getItem('avatar') || '';
} catch {
  meuAvatar = '';
}

const formatarHora = (ts) =>
  new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

const mostrarErro = (texto) => {
  erroBox.textContent = texto;
  erroBox.hidden = false;
  clearTimeout(temporizador);
  temporizador = setTimeout(() => (erroBox.hidden = true), 3500);
};

const rolar = () => {
  mensagens.scrollTop = mensagens.scrollHeight;
};

const criarAvatar = (nome, tamanho) => {
  const foto = nome === eu && meuAvatar ? meuAvatar : avatares.get(nome);
  let elemento;
  if (foto) {
    elemento = document.createElement('img');
    elemento.src = foto;
    elemento.alt = nome;
  } else {
    elemento = document.createElement('span');
    elemento.textContent = (nome || '?').charAt(0).toUpperCase();
  }
  elemento.className = `av ${tamanho}`;
  elemento.dataset.nome = nome;
  elemento.dataset.tam = tamanho;
  return elemento;
};

const atualizarAvatares = () => {
  document.querySelectorAll('.av').forEach((el) => {
    el.replaceWith(criarAvatar(el.dataset.nome, el.dataset.tam));
  });
};

const processarImagem = (arquivo, max, qualidade, quadrado) =>
  new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onerror = () => reject(new Error('Não foi possível ler o arquivo'));
    leitor.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Imagem inválida'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (quadrado) {
          const lado = Math.min(img.width, img.height);
          canvas.width = max;
          canvas.height = max;
          ctx.drawImage(
            img,
            (img.width - lado) / 2,
            (img.height - lado) / 2,
            lado,
            lado,
            0,
            0,
            max,
            max
          );
        } else {
          const escala = Math.min(1, max / Math.max(img.width, img.height));
          canvas.width = Math.round(img.width * escala);
          canvas.height = Math.round(img.height * escala);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        }
        resolve(canvas.toDataURL('image/jpeg', qualidade));
      };
      img.src = leitor.result;
    };
    leitor.readAsDataURL(arquivo);
  });

const blobParaDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onerror = () => reject(new Error('Falha ao processar o áudio'));
    leitor.onload = () => resolve(leitor.result);
    leitor.readAsDataURL(blob);
  });

const adicionarMensagem = (dados) => {
  const tipo = dados.tipo || 'texto';
  const item = document.createElement('li');
  item.className = dados.nome === eu ? 'minha' : 'recebida';
  if (dados.privada) item.classList.add('privada');
  if (tipo !== 'texto') item.classList.add('midia');

  const autor = document.createElement('div');
  autor.className = 'autor';
  const rotulo = document.createElement('span');
  rotulo.textContent = dados.privada
    ? dados.nome === eu
      ? `Privada para ${dados.para}`
      : `Privada de ${dados.nome}`
    : dados.nome;
  autor.append(criarAvatar(dados.nome, 'mini'), rotulo);

  let conteudo;
  if (tipo === 'imagem') {
    conteudo = document.createElement('img');
    conteudo.className = 'foto-msg';
    conteudo.src = dados.midia;
    conteudo.alt = `Foto de ${dados.nome}`;
    conteudo.addEventListener('click', () => {
      lightboxImg.src = dados.midia;
      lightbox.hidden = false;
    });
    conteudo.addEventListener('load', rolar);
  } else if (tipo === 'audio') {
    conteudo = document.createElement('audio');
    conteudo.className = 'audio-msg';
    conteudo.controls = true;
    conteudo.preload = 'metadata';
    conteudo.src = dados.midia;
  } else {
    conteudo = document.createElement('span');
    conteudo.className = 'texto';
    conteudo.textContent = dados.mensagem;
  }

  const hora = document.createElement('span');
  hora.className = 'hora';
  hora.textContent = formatarHora(dados.hora);

  item.append(autor, conteudo, hora);
  mensagens.appendChild(item);
  rolar();
};

const adicionarAviso = (texto) => {
  const item = document.createElement('li');
  item.className = 'aviso';
  item.textContent = texto;
  mensagens.appendChild(item);
  rolar();
};

const entrar = (nome, sala) => {
  socket.emit('entrar', { nome, sala, avatar: meuAvatar }, (res) => {
    if (!res || res.erro) {
      mostrarErro(res ? res.erro : 'Sem resposta do servidor');
      salaSelect.value = salaAtual || salaSelect.value;
      return;
    }
    eu = res.nome;
    salaAtual = res.sala;
    nomeInput.disabled = true;
    salaSelect.value = res.sala;
    mensagemInput.disabled = false;
    botaoEnviar.disabled = false;
    botaoFoto.disabled = false;
    botaoAudio.disabled = false;
    botaoEntrar.hidden = true;
    statusBox.hidden = false;
    statusTexto.textContent = `Conectado como ${eu} em #${res.sala}`;
    meuAvatarBox.replaceChildren(criarAvatar(eu, 'grande'));
    mensagens.innerHTML = '';
    res.historico.forEach(adicionarMensagem);
    adicionarAviso(`Você entrou em #${res.sala}`);
    mensagemInput.focus();
  });
};

const enviar = (carga) => {
  if (!eu) return mostrarErro('Entre em uma sala primeiro');
  if (!socket.connected) return mostrarErro('Sem conexão com o servidor');
  socket.emit('chat message', { ...carga, para: destinoSelect.value }, (res) => {
    if (!res || res.erro) mostrarErro(res ? res.erro : 'Falha ao enviar');
  });
};

formEntrada.addEventListener('submit', (event) => {
  event.preventDefault();
  const nome = nomeInput.value.trim();
  if (!nome) return mostrarErro('Digite seu nome antes de entrar');
  entrar(nome, salaSelect.value);
});

salaSelect.addEventListener('change', () => {
  if (eu) entrar(eu, salaSelect.value);
});

formEnvio.addEventListener('submit', (event) => {
  event.preventDefault();
  const mensagem = mensagemInput.value.trim();
  if (!mensagem) return mostrarErro('Digite uma mensagem antes de enviar');
  enviar({ tipo: 'texto', mensagem });
  mensagemInput.value = '';
});

fotoPerfilInput.addEventListener('change', async () => {
  const arquivo = fotoPerfilInput.files[0];
  fotoPerfilInput.value = '';
  if (!arquivo) return;
  if (!arquivo.type.startsWith('image/')) return mostrarErro('Escolha um arquivo de imagem');
  try {
    meuAvatar = await processarImagem(arquivo, 128, 0.8, true);
  } catch (erro) {
    return mostrarErro(erro.message);
  }
  try {
    localStorage.setItem('avatar', meuAvatar);
  } catch {
    meuAvatar = meuAvatar;
  }
  atualizarAvatares();
  socket.emit('avatar', meuAvatar, (res) => {
    if (res && res.erro) mostrarErro(res.erro);
  });
});

botaoFoto.addEventListener('click', () => fotoInput.click());

fotoInput.addEventListener('change', async () => {
  const arquivo = fotoInput.files[0];
  fotoInput.value = '';
  if (!arquivo) return;
  if (!arquivo.type.startsWith('image/')) return mostrarErro('Escolha um arquivo de imagem');
  try {
    const midia = await processarImagem(arquivo, 900, 0.75, false);
    enviar({ tipo: 'imagem', midia });
  } catch (erro) {
    mostrarErro(erro.message);
  }
});

let gravador = null;
let fluxo = null;
let cronometro = null;
let descartar = false;

const restaurarCampo = () => {
  clearInterval(cronometro);
  if (fluxo) fluxo.getTracks().forEach((faixa) => faixa.stop());
  fluxo = null;
  gravador = null;
  botaoAudio.classList.remove('gravando');
  botaoCancelar.hidden = true;
  tempoBox.hidden = true;
  mensagemInput.disabled = false;
  mensagemInput.placeholder = placeholderPadrao;
  botaoFoto.disabled = false;
};

const pararGravacao = (cancelar) => {
  if (!gravador || gravador.state === 'inactive') return;
  descartar = cancelar;
  gravador.stop();
};

const iniciarGravacao = async () => {
  if (!eu) return mostrarErro('Entre em uma sala primeiro');
  if (!navigator.mediaDevices || !window.MediaRecorder) {
    return mostrarErro('Seu navegador não suporta gravação de áudio');
  }
  try {
    fluxo = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    return mostrarErro('Permissão do microfone negada');
  }

  const pedacos = [];
  descartar = false;
  gravador = new MediaRecorder(fluxo);
  const tipoMime = gravador.mimeType;

  gravador.ondataavailable = (evento) => {
    if (evento.data.size) pedacos.push(evento.data);
  };

  gravador.onstop = async () => {
    const cancelado = descartar;
    restaurarCampo();
    if (cancelado || !pedacos.length) return;
    try {
      const midia = await blobParaDataUrl(new Blob(pedacos, { type: tipoMime }));
      if (midia.length > 2500000) return mostrarErro('Áudio muito longo');
      enviar({ tipo: 'audio', midia });
    } catch (erro) {
      mostrarErro(erro.message);
    }
  };

  gravador.start();
  botaoAudio.classList.add('gravando');
  botaoCancelar.hidden = false;
  tempoBox.hidden = false;
  tempoBox.textContent = '0:00';
  mensagemInput.disabled = true;
  mensagemInput.placeholder = 'Gravando áudio...';
  botaoFoto.disabled = true;

  let segundos = 0;
  cronometro = setInterval(() => {
    segundos += 1;
    tempoBox.textContent = `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`;
    if (segundos >= 60) pararGravacao(false);
  }, 1000);
};

botaoAudio.addEventListener('click', () => {
  if (gravador && gravador.state === 'recording') pararGravacao(false);
  else iniciarGravacao();
});

botaoCancelar.addEventListener('click', () => pararGravacao(true));

lightbox.addEventListener('click', () => (lightbox.hidden = true));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') lightbox.hidden = true;
});

socket.on('chat message', adicionarMensagem);
socket.on('aviso', adicionarAviso);

socket.on('usuarios', (lista) => {
  lista.forEach((u) => {
    if (u.avatar) avatares.set(u.nome, u.avatar);
    else avatares.delete(u.nome);
  });

  const atual = destinoSelect.value;
  destinoSelect.innerHTML = '<option value="">Todos</option>';
  lista
    .filter((u) => u.nome !== eu)
    .forEach((u) => {
      const opcao = document.createElement('option');
      opcao.value = u.nome;
      opcao.textContent = `Privado: ${u.nome}`;
      destinoSelect.appendChild(opcao);
    });
  destinoSelect.value = lista.some((u) => u.nome === atual) ? atual : '';
  atualizarAvatares();
});

socket.on('connect', () => {
  if (eu && salaAtual) entrar(eu, salaAtual);
});

socket.on('disconnect', () => {
  statusTexto.textContent = 'Conexão perdida. Reconectando...';
});

socket.on('connect_error', () => mostrarErro('Não foi possível conectar ao servidor'));

['geral', 'dev', 'design', 'suporte'].forEach((sala) => {
  const opcao = document.createElement('option');
  opcao.value = sala;
  opcao.textContent = `# ${sala}`;
  salaSelect.appendChild(opcao);
});
