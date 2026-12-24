# NaRoda-App — Especificação: Bomba de Palavras

> **Documento:** `09-especificacao-bomba-de-palavras.md`
> **Modo:** 1 celular, offline, 2 a 16 jogadores
> **Fonte de verdade no código:** `packages/shared/src/bomba.ts` (regras) e `packages/shared/src/bomba-data.ts` (conteúdo)

## 1. Modos

### 1.1 Bomba (pavio secreto)
1. Quem começa é sorteado. A cada rodada sai um desafio:
   - **Diga 1 e passe:** o mesmo tema roda a mesa inteira, sem repetir resposta.
   - **Diga 3:** o tema muda a cada pessoa.
2. Ao tocar em **Respondi! Passar**, a vez vai para a próxima pessoa viva.
3. O tempo é sorteado e nunca aparece na tela: *Curto* 10–20 s, *Normal* 10–35 s (padrão), *Longo* 20–50 s. Só o tique-taque, a vibração e o pulo da bomba aceleram.
4. Quem estiver com o celular na explosão perde uma vida (1, 2, 3 ou 5 vidas). A tela permite corrigir quem estava segurando.
5. Vence quem sobrar. Quem perdeu a vida começa a rodada seguinte, se ainda estiver vivo.

### 1.2 5 Segundos
1. A pessoa anterior na roda segura o celular e lê o desafio em voz alta.
2. Ao tocar em **Valendo!**, a pessoa da vez tem 5 segundos fixos para falar 3 itens.
3. A roda decide se valeu 1 ponto. Todos jogam o mesmo número de vezes (3, 5 ou 8). Empate divide a posição.

Nos dois modos dá para trocar o desafio uma vez por vez. Abrir as regras, a janela de sair ou tirar o app de foco pausa o tempo.

## 2. Conteúdo
Seis pacotes livres para todas as idades, com 350+ desafios. Temas com muitas respostas são `amplos`; os demais, `curtos`, só saem como "Diga 3". Nenhum desafio se repete até o monte acabar.

## 3. Som
- **Android/iOS:** arquivos em `apps/mobile/assets/sounds`, tocados com `expo-audio`. Não pede permissão de microfone.
- **Navegador:** sons gerados com Web Audio (`bombaSound.web.ts`).
