# Testes-Nucleares: Reator do Pagode

Controle o reator da usina de Nova Cavaquinho (ou deixe o agente controlar). Se vazar, o vírus escapa
e a cidade vira um exército de zumbis dançando pagode.

**Jogar:** https://benedictromanov-crypto.github.io/Testes-Nucleares/ (ou baixe e abra `index.html`).

## Como funciona

- Simulação escrita em [Blood](https://github.com/anomalyco/blood) (0.0.29, pré-alfa), compilada para WebAssembly.
- `game/`: física do reator, falhas, cidade e agente operador. `web/`: tela e som.
- Física simplificada para jogo: cinética pontual, Doppler, xenônio, boro, calor de decaimento,
  fervura, gerador de vapor e contenção. Não é um modelo de engenharia.

## Desenvolver

Precisa de Blood 0.0.29, Clang 16+, `wasm-ld` e Python 3.

```sh
blood test                # testes da simulação
python3 tools/build.py    # gera index.html
```

## Como vencer

Sobreviva a 5 turnos de 150 s. Conserte peças cedo, não deixe o gerador de vapor secar e use o modo
Conselheiro para o agente recuperar o foco. Espaço aciona o SCRAM.
