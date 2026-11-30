# Chat XYZ

Chat interno em tempo real com Node.js, Express, HTTP e Socket.io.

## Rodar localmente

```
npm install
npm start
```

Acesse http://localhost:3000

## Recursos

- Mensagens em tempo real
- Várias salas (geral, dev, design, suporte)
- Mensagens privadas (clique em um usuário da lista)
- Aviso de entrada e saída de usuários
- Validação de nome e mensagem
- Histórico das últimas 100 mensagens por sala
- Reconexão automática

## Publicar no GitHub

```
git init
git add .
git commit -m "Chat XYZ"
git branch -M main
git remote add origin https://github.com/SEU_USUARIO/chat-xyz.git
git push -u origin main
```

## Publicar no Render

1. Em render.com, clique em New > Web Service
2. Conecte o repositório do GitHub
3. Build Command: `npm install`
4. Start Command: `npm start`
5. Clique em Create Web Service
