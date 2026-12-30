# Esquadrão Fenda

Atirador de multidões em ficção científica para telemóvel, tablet e computador. Mova o esquadrão, escolha portais, combine armas e sobreviva a 50 rondas ou ao modo infinito. Corre no browser, sem servidor, conta ou pagamentos.

## Executar

Requer Node.js 22 ou superior.

```bash
npm install
npm run dev        # jogar em http://localhost:5173
npm test           # todos os testes
npm run balance    # bot joga 8 campanhas e mostra a ronda alcançada
npm run build      # verifica tipos e gera dist/
npm run preview    # serve dist/ localmente
```

`npm run dev` também mostra um endereço de rede para abrir no telemóvel, na mesma rede Wi-Fi.

## Publicar

`dist/` é um site estático com caminhos relativos: pode ser colocado em GitHub Pages, Netlify, Cloudflare Pages ou semelhante. Em HTTPS pode ser instalado como aplicação e funciona offline depois da primeira visita completa.

## Controlos

| Ação | Toque / rato | Teclado |
|---|---|---|
| Mover | Arrastar na arena | ← → ou A D |
| Habilidades | Botões em baixo | 1 2 3 4 |
| Pausa | Botão Pausa | P ou Esc |
| Escolher melhoria | Tocar no cartão | 1 2 3 |

O disparo é automático. Parâmetros úteis no endereço: `?seed=7` (partida reproduzível) e `?fps=1` (contador de FPS).

## Estrutura

- `src/data/`: configuração de armas, inimigos, chefes, classes, portais, melhorias, ambientes e curvas de dificuldade (`config.ts`).
- `src/game/core/world.ts`: simulação, independente da interface; os outros módulos de `src/game/` dividem-se por responsabilidade.
- `src/game/ui/` e `src/game/scenes/`: ecrãs, renderização, controlos e som.
- `src/tests/`: testes e bot.

Uma arma nova é, em geral, uma entrada em `weapons.ts`. Um inimigo novo precisa de uma entrada em `enemies.ts` e de um comportamento em `behaviors.ts`.

## Implementado

- 20 armas, 5 raridades, 8 modificadores (máximo de 3 por arma), 1 arma principal e 2 auxiliares.
- 12 inimigos, 8 classes e 5 chefes com ataques sinalizados e fases de vulnerabilidade.
- Portais benéficos, adversos e melhoráveis a tiro; pelo menos um lado é sempre benéfico.
- Campanha de 50 rondas, sobrevivência infinita, 6 eventos, 3 objetivos, 5 ambientes.
- 17 melhorias de ronda, 4 habilidades, sobrecarga, desbloqueios, melhorias permanentes, missões e recordes.
- Tutorial, pausa automática em segundo plano, som sintetizado e opções de som, vibração, flashes, efeitos e desempenho.

## Testes realizados

- **Automatizados:** 53 testes (dano das 20 armas, portais, limites, comportamentos, pausa, reinício, vitória, derrota, gravação corrompida, rondas 1, 5, 10, 20, 50 e 55).
- **Browser (Edge headless, toque emulado):** 360×800, 390×844, 768×1024, 1440×900 e 844×390, sem sobreposições nem erros de consola. Verificados também dois dedos em simultâneo, segundo plano, mudança de orientação, persistência e modo offline.
- **Desempenho:** 60 FPS num computador, com 53 inimigos no ecrã.
- **Balanceamento:** 8 campanhas jogadas pelo bot, sem melhorias permanentes: 2 vitórias; as derrotas foram entre as rondas 35 e 50.

## Limitações

- Não foi testado em telemóveis ou tablets físicos, nem em Safari ou Firefox.
- O balanceamento foi medido com um bot que reage de imediato, não com jogadores. As armas não foram equilibradas uma a uma.
- Uma expedição não pode ser retomada depois de fechar a página; recordes, núcleos e desbloqueios ficam guardados.
- Arte feita de formas geométricas desenhadas por código; há efeitos sonoros, mas não há música.
- Os ambientes diferem em cores, num tipo de obstáculo e nos inimigos mais frequentes, não na forma da arena.

## Decisões técnicas

- **Canvas 2D sem motor externo:** cerca de 28 kB de JavaScript comprimido.
- **Dificuldade:** `P(r)` e `H(r)` seguem a especificação, mas só com eles o bot vencia 8 em 8 campanhas. Foram acrescentados `densityFactor` e `toughness` em `config.ts`.
- **Poder de fogo sublinear:** mais soldados aumentam sempre o dano, mas cada vez menos.
- **Excedente acima de 40 soldados:** convertido num bónus de dano até 50%.
