# NaRoda-App — Visão do Produto, Regras Gerais e Referências de Mercado

> **Documento:** `01-visao-do-produto.md`  
> **Status:** Base Oficial de Produto  
> **Custo-alvo:** R$ 0,00 (gratuito para construir, hospedar, distribuir e jogar)

---

## 1. Visão Geral do NaRoda-App

O **NaRoda-App** é um hub mobile de *party games* (jogos sociais e de festa) criado para pessoas jogarem **presencialmente com amigos** — no churrasco, na resenha, na sala de casa, em viagens ou em qualquer encontro.

Em vez de obrigar o grupo a baixar vários aplicativos diferentes (cheios de anúncios, contas obrigatórias ou pacotes pagos), o NaRoda reúne diversos jogos de dinâmica presencial em um único lugar, com foco em rapidez para começar e simplicidade máxima de uso.

### Filosofia Central: "A diversão acontece fora da tela"
O celular não é o centro das atenções: ele atua apenas como **baralho, cronômetro, sorteador, moderador ou distribuidor de papéis secretos**. O objetivo de cada jogo é provocar conversa, mímica, blefe, acusação bem-humorada, risadas e interação olho no olho na roda.

---

## 2. Princípios e Regras Inegociáveis do Produto

1. **Zero Login / Zero Burocracia**
   - É expressamente proibido exigir cadastro, e-mail, senha, confirmação por SMS ou login social (Google/Apple) para abrir e jogar.
   - O tempo entre abrir o aplicativo e iniciar a primeira rodada deve ser medido em **segundos**.

2. **Perfil Simples e Efêmero**
   - Para modos multiplayer, o jogador informa apenas um **Apelido (Nickname)** e escolhe um **Avatar/Cor**.
   - Esses dados ficam salvos localmente no dispositivo (junto a um identificador técnico anônimo gerado pelo próprio app) para que o jogador não precise digitar o nome toda vez que abrir o NaRoda.

3. **Entrada Rápida em Salas Multiplayer**
   - Um jogador cria a sala (**Host**) e recebe automaticamente um **Código Curto de Sala** (4 a 5 caracteres alfanuméricos maiúsculos, evitando caracteres ambíguos como `0`/`O` e `1`/`I`, por exemplo `RODA7`) e um **QR Code** na tela.
   - Os amigos entram digitando o código ou apontando a câmera para o QR Code — sem convite por e-mail ou lista de amigos.

4. **Resiliência na Roda**
   - No churrasco ou na festa, telas apagam, o Wi-Fi oscila e pessoas minimizam o app.
   - O jogador **não pode ser expulso da partida** por uma queda momentânea de conexão: ao reabrir ou voltar ao app, a reconexão restaura sua vaga, seu papel secreto e sua pontuação automaticamente.

5. **Offline-First nos Jogos de 1 Celular**
   - Todos os jogos da categoria **1 Celular** devem funcionar **100% sem internet** (ideal para sítios, praias, ônibus ou locais sem sinal), usando os pacotes de palavras e categorias armazenados em cache local no aparelho.

6. **100% Gratuito (R$ 0,00)**
   - Nenhum jogo, baralho básico ou funcionalidade essencial pode ficar atrás de paywall.
   - Sem anúncios invasivos interrompendo cronômetros ou momentos decisivos da partida.

7. **Jogue Online no Navegador ou Instalado via APK**
   - **Online no navegador (Web/PWA):** qualquer pessoa — no Android, iPhone ou computador — pode abrir o link (`https://rafaelviana-dev.github.io/naroda-app`) ou ler o QR Code e jogar na hora, sem baixar o `.apk`. Depois do primeiro acesso, também dá para fixar na tela inicial como PWA e jogar os modos de 1 celular offline.
   - **App Android (`NaRoda.apk`):** opção para quem prefere o aplicativo nativo instalado no celular, com uso offline imediato e acesso ao sensor de inclinação no *Quem Sou Eu?*.
   - **Mesma sala em tempo real:** quem entra pelo navegador e quem usa o `.apk` jogam juntos na mesma sala multiplayer sem nenhuma diferença de regra.

---

## 3. Modos de Dinâmica Suportados

O NaRoda-App organiza seus jogos em dois formatos principais (além de jogos híbridos que suportam ambos):

| Aspecto | Modo 1 — Um Único Celular ("Na Roda") | Modo 2 — Múltiplos Celulares ("Sala Multiplayer") |
| :--- | :--- | :--- |
| **Quantos aparelhos precisa** | Apenas **1 celular** para o grupo todo | **1 celular por jogador** (todos conectados à mesma sala) |
| **Internet necessária?** | **Não** (funciona 100% offline) | **Sim** (conexão em tempo real via sala) |
| **Fluxo de entrada** | Abre o jogo, adiciona nomes (se necessário) e joga na hora | Host cria sala -> compartilha Código ou QR Code -> todos entram |
| **Dinâmica física** | Celular na testa, passar o aparelho de mão em mão com tela de proteção, ou sorteio central na mesa | Cada jogador olha apenas a própria tela (respostas simultâneas, cartas secretas ou votação anônima) |
| **Melhor cenário** | Início imediato, locais sem internet, bateria acabando nos outros celulares | Jogos com respostas simultâneas, papéis secretos sem passar celular, votação secreta |

### Regras de UX por Modo
- **Passar o Celular (1 Aparelho):** Sempre exibir uma **tela intermediária de proteção** (*"Passe o celular para [Nome] — toque para revelar"*), evitando que outros jogadores vejam acidentalmente a palavra secreta durante a troca de mãos.
- **Sala Multiplayer (Múltiplos Aparelhos):** O **Host** controla início de partida, regras (tempo, número de rodadas, categorias) e pode expulsar jogadores fantasmas ou pular fases travadas caso alguém saia da roda.

---

## 4. Catálogo Inicial de Jogos (MVP) e Expansão Futura

### 4.1 Jogos Planejados para o MVP

#### 1. Quem Sou Eu? (`1 Celular` • Offline)
- **Dinâmica:** Um jogador escolhe um baralho temático (ex.: *Cultura Brasileira*, *Filmes e Séries*, *Animais*, *Celebridades*, *Comidas de Boteco*) e posiciona o celular na testa, com a tela virada para a roda.
- **Interação:** Os amigos dão dicas faladas ou fazem mímica sem falar a palavra.
- **Controles:** Inclinar o celular para baixo marca **Acertou** (som positivo + vibração); inclinar para cima marca **Passou**. Há também botões discretos nas laterais para quem preferir jogar sem sensor.
- **Fim da rodada:** Ao zerar o cronômetro, exibe o resumo do que o jogador acertou e pulou.

#### 2. Quem é o Impostor? (`Híbrido: 1 Celular Offline OU Múltiplos Celulares`)
- **Dinâmica:** O app sorteia um tema e uma palavra secreta (ex.: Tema *Churrasco*, Palavra *"Picanha"*).
- **Papéis:**
  - **Maioria dos jogadores (Tripulação/Roda):** Recebe a palavra secreta exata (*"Picanha"*).
  - **Impostor(es) (1 ou mais configuráveis):** Recebe apenas *"Você é o Impostor"* — ou, no modo opcional **Palavra Disfarçada**, recebe uma palavra parecida sem saber que é o impostor (ex.: *"Linguiça"*).
- **Rodada presencial:** Cada pessoa na roda dá **uma dica curta ou resposta de uma palavra** em voz alta sem entregar demais. O impostor precisa blefar e se misturar.
- **Votação:**
  - No modo **Multiplayer**, todos votam secretamente nos próprios celulares.
  - No modo **1 Celular**, a roda vota verbalmente (ou passa o celular) e o app revela quem era o impostor e qual era a palavra.

#### 3. Adedonha / Stop! Multiplayer (`Múltiplos Celulares` • Tempo Real)
- **Dinâmica:** O Host escolhe as categorias (ex.: *Nome, CEP, Animal, Comida, Cor, Objeto, Minha Sogra É...*) e o tempo máximo ou modo livre.
- **Rodada:** O servidor sorteia a letra e libera a digitação simultânea no celular de todos os jogadores.
- **O botão STOP!:** Assim que um jogador preencher todas as categorias e tocar em **STOP!**, o servidor **trava imediatamente** a tela de todos os demais participantes (com garantia de justiça em tempo real, evitando conflito de dois cliques quase simultâneos).
- **Validação Democrática na Roda:** As respostas de cada categoria são exibidas para todos; a própria roda vota rapidamente para aceitar ou anular respostas absurdas/inventadas, aplicando a pontuação (ex.: 10 pontos para única, 5 para repetida, 0 para inválida/vazia).

### 4.2 Backlog de Expansão do Hub (Pós-MVP)
- **Quem é Mais Provável? (`1 Celular` ou `Multiplayer`)**: Cartas do tipo *"Quem da roda tem mais chance de perder o voo?"* com votação simultânea ou apontar de dedos no "3, 2, 1".
- **Mestre do Blefe (Estilo Fibbage / Psych!) (`Multiplayer`)**: Pergunta curiosa ou fato bizarro; cada um inventa uma resposta falsa convincente no celular e todos votam tentando achar a verdadeira.
- **Sintonia (Estilo Wavelength) (`1 Celular` ou `Multiplayer`)**: Um jogador recebe um número secreto de 1 a 10 entre dois extremos (ex.: *Frio <-> Quente*) e dá uma dica; a roda discute para cravar o nível.
- **Telefone Sem Fio / Desenho (`Multiplayer`)**: Frase -> desenho -> adivinhação passando pelos celulares da sala.

---

## 5. Pesquisa de Referências de Mercado (Benchmark)

Para construir o **NaRoda-App** com mecânicas já validadas mundialmente — e evitar os defeitos dos concorrentes — foram analisadas as principais referências do mercado de *party games* mobile:

| Referência | Formato Principal | O que funciona muito bem (O que adotar) | Pontos fracos / Dores (Como o NaRoda supera) |
| :--- | :--- | :--- | :--- |
| **Heads Up! / CharadesApp** | 1 Celular (na testa) | Início em 5 segundos; uso intuitivo de giroscópio/acelerômetro; feedback sonoro e visual imediato; gravação/resumo da rodada. | Vários baralhos pagos ou trancados por assinatura; pouco foco na cultura brasileira gratuita. |
| **Undercover / Spyfall / Out of the Loop** | 1 Celular ou Múltiplos | Mecânica genial de informação assimétrica (todos sabem algo, um não sabe); provoca debate intenso fora da tela com setup mínimo. | Apps separados só para um jogo; versões gratuitas limitam muito os temas ou exibem anúncios entre rodadas. |
| **StopotS** | Múltiplos Celulares | Referência brasileira de Adedonha sem cadastro (apelido + avatar + sala privada) e validação coletiva das respostas pelos próprios jogadores. | Interface focada em web/desktop ou pesada no celular; não reúne outros jogos de roda no mesmo lugar. |
| **Gartic Phone** | Múltiplos Celulares | Prova absoluta de que entrar por link/código simples sem criar conta explode a adesão em grupos de amigos. | Depende 100% de internet e é focado apenas na mecânica de desenho/telefone sem fio. |
| **Jackbox Party Packs / Psych!** | Múltiplos Celulares (+ Tela ou só celulares) | Padrão ouro do **Room Code curto de 4 letras**; cada celular funciona como controle privado para blefes e votos secretos. | Jackbox exige PC/console + TV e é pago (em dólar) e em inglês; Psych! limita pacotes gratuitos. |
| **Pocket Party / Plato** | Hub Multi-Jogos | Validam o modelo **"um único app com vários jogos"** para o grupo não precisar baixar 5 apps diferentes durante a festa. | Plato funciona quase como mensageiro online (perde foco presencial); Pocket Party cobra assinatura por pacotes completos. |
| **Spaceteam** | Múltiplos Celulares (Local) | Demonstra como telas individuais podem forçar gritaria, urgência e comunicação presencial intensa na mesa. | Apenas um único modo de jogo muito caótico para grupos mais tranquilos. |

### Posicionamento Único do NaRoda-App
O **NaRoda-App** une os maiores acertos dessas referências em um único produto:
- A **praticidade imediata e offline** do *Heads Up!* e *Out of the Loop* nos jogos de 1 celular;
- A **fluidez sem login por apelido e código de sala** do *StopotS*, *Gartic Phone* e *Jackbox*;
- A **consolidação em hub único** do *Pocket Party*;
- Tudo **100% em Português-BR**, adaptado para a resenha brasileira e **totalmente gratuito (R$ 0,00)**.
