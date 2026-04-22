# Editor Textual Ultra Pro Max 7.0

Editor de texto minimalista no estilo *sketch/Excalidraw* com gravação e replay de histórico de digitação com fidelidade temporal.

## Estrutura

```
/
├── frontend/
│   ├── index.html   — Estrutura HTML e layout
│   ├── style.css    — Design Excalidraw (Caveat font, sketch borders)
│   └── script.js    — Lógica: undo/redo, save, backup, histórico
├── backend/
│   └── server.py    — Servidor HTTP local (serve a pasta frontend/)
└── README.md
```

## Funcionalidades

| Função | Descrição | Atalho |
|---|---|---|
| **Desfazer** | Reverte a última ação de edição | `Ctrl+Z` |
| **Refazer** | Reaplica a ação desfeita | `Ctrl+Y` / `Ctrl+Shift+Z` |
| **Salvar** | Marca o ponto salvo atual | `Ctrl+S` |
| **Backup** | Reverte o texto ao último ponto salvo | — |
| **Histórico** | Abre o replay com fidelidade temporal | — |

### Histórico — Replay Fiel

O editor grava cada mudança no texto com seu timestamp de performance (`performance.now()`). Ao abrir o modal de **Histórico**, o replay reproduz cada estado com os intervalos reais de digitação, incluindo pausas naturais do usuário.

**Opções de velocidade:** 0.5×, 1×, 2×, 5×, 10×  
**Controles:** Play, Pausar/Continuar, Parar  
**Barra de progresso** com tempo decorrido / total

## Como executar

Execute o servidor a partir da raiz do projeto:

```bash
python backend/server.py
```

O servidor iniciará na porta **7070** e abrirá o navegador automaticamente em `http://localhost:7070`.

> Requer Python 3.x — nenhuma dependência externa necessária.

## Design

- Fonte: [Caveat](https://fonts.google.com/specimen/Caveat) + Caveat Brush (Google Fonts)  
- Estética sketch com bordas sólidas, sombras deslocadas e papel amarelado  
- Linhas de caderno sutis no fundo  
- Toasts animados para cada ação
