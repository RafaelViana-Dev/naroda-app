import { fisherYatesShuffle } from './utils';

/**
 * Regras e conteúdo PT-BR do jogo Resposta Secreta (docs/10-especificacao-resposta-secreta.md).
 * Livre para todas as idades. O estado da partida vive no servidor (secret.engine.ts).
 */

export type SecretPackId = 'PIOR_NOME' | 'IMAGINACAO' | 'BRASIL' | 'COMPLETE' | 'COTIDIANO';

export interface SecretPack {
  id: SecretPackId;
  name: string;
}

export interface SecretQuestion {
  id: string;
  pack: SecretPackId;
  text: string;
}

export interface SecretRoomSettings {
  packs: SecretPackId[];
  totalRounds: number;
  answerSeconds: number;
}

/** Fluxo linear: pergunta, envio, votação e resultado. O lobby é o da própria sala. */
export type SecretPhase = 'QUESTION' | 'ANSWERING' | 'VOTING' | 'RESULT';

export interface SecretAnswerOption {
  id: string;
  text: string;
}

export interface SecretAnswerResult extends SecretAnswerOption {
  /** Mais de uma pessoa quando as respostas são iguais. */
  authors: { playerId: string; nickname: string; avatar: string }[];
  voters: { playerId: string; nickname: string }[];
  points: number;
  unanimous: boolean;
}

export interface SecretPublicState {
  phase: SecretPhase;
  roundNumber: number;
  totalRounds: number;
  question: SecretQuestion;
  phaseEndsAt: number | null;
  /** Relógio do servidor no envio: o cliente corrige o próprio relógio com ele. */
  serverTime: number;
  activePlayerIds: string[];
  submittedPlayerIds: string[];
  votedPlayerIds: string[];
  /** Respostas anônimas e embaralhadas; só durante a votação. */
  options: SecretAnswerOption[];
  /** Com autores e votos; só no resultado, da mais para a menos votada. */
  results: SecretAnswerResult[];
}

/** Enviado só para a própria pessoa: permite bloquear o voto na resposta dela. */
export interface SecretPrivateState {
  roomCode: string;
  roundNumber: number;
  answer: string | null;
  ownOptionId: string | null;
  votedOptionId: string | null;
}

export const SECRET_MIN_PLAYERS = 3;
export const SECRET_ANSWER_MAX_LENGTH = 60;
export const SECRET_ROUND_OPTIONS = [3, 5, 7, 10] as const;
export const SECRET_ANSWER_SECONDS_OPTIONS = [45, 60, 90] as const;
export const SECRET_POINTS_PER_VOTE = 100;
export const SECRET_UNANIMOUS_BONUS = 100;

export const SECRET_PACKS: readonly SecretPack[] = [
  { id: 'PIOR_NOME', name: 'O Pior de Todos' },
  { id: 'IMAGINACAO', name: 'Imaginação Solta' },
  { id: 'BRASIL', name: 'Coisas de Brasil' },
  { id: 'COMPLETE', name: 'Complete a Frase' },
  { id: 'COTIDIANO', name: 'Vida Real' },
];

export const DEFAULT_SECRET_SETTINGS: SecretRoomSettings = {
  packs: SECRET_PACKS.map((p) => p.id),
  totalRounds: 5,
  answerSeconds: 60,
};

const QUESTION_TEXTS: Record<SecretPackId, readonly string[]> = {
  PIOR_NOME: [
    'Qual seria o pior nome para uma academia?',
    'Qual seria o pior nome para um restaurante?',
    'Qual seria o pior nome para uma pizzaria?',
    'Qual seria o pior nome para um salão de beleza?',
    'Qual seria o pior nome para uma creche?',
    'Qual seria o pior nome para um hospital?',
    'Qual seria o pior nome para uma companhia aérea?',
    'Qual seria o pior nome para uma banda de forró?',
    'Qual seria o pior nome para um time de futebol?',
    'Qual seria o pior nome para um navio?',
    'Qual seria o pior nome para um cachorro bravo?',
    'Qual seria o pior nome para um super-herói?',
    'Qual seria o pior nome para um perfume?',
    'Qual seria o pior nome para uma autoescola?',
    'Qual seria o pior nome para um hotel de luxo?',
    'Qual seria o pior nome para um aplicativo de namoro?',
    'Qual seria o pior nome para uma marca de papel higiênico?',
    'Qual seria o pior nome para um grupo da família?',
    'Qual seria o pior sabor de sorvete?',
    'Qual seria o pior sabor de pizza?',
    'Qual seria o pior sabor de pasta de dente?',
    'Qual seria o pior recheio de pastel?',
    'Qual seria o pior tema para uma festa infantil?',
    'Qual seria o pior presente de casamento?',
    'Qual seria o pior presente de amigo secreto?',
    'Qual seria a pior coisa para ouvir do piloto do avião?',
    'Qual seria a pior coisa para ouvir do dentista?',
    'Qual seria a pior coisa para ouvir do cabeleireiro?',
    'Qual seria a pior coisa para dizer numa entrevista de emprego?',
    'Qual seria a pior coisa para gritar numa biblioteca?',
    'Qual seria a pior frase para uma camiseta?',
    'Qual seria a pior frase para um para-choque de caminhão?',
    'Qual seria o pior superpoder do mundo?',
    'Qual seria o pior toque de celular?',
    'Qual seria a pior música para tocar num casamento?',
    'Qual seria o pior lugar para tirar uma soneca?',
    'Qual seria o pior lugar para um pedido de casamento?',
    'Qual seria o pior esporte para as Olimpíadas?',
    'Qual seria a pior desculpa para faltar no trabalho?',
    'Qual seria a pior senha para o Wi-Fi?',
    'Qual seria o pior slogan para uma funerária?',
    'Qual seria o pior emprego de férias?',
  ],
  IMAGINACAO: [
    'O que os cachorros pensam quando a gente sai de casa?',
    'O que os gatos conversam quando ninguém está olhando?',
    'O que um ET diria depois de passar um dia no Brasil?',
    'Se a sua geladeira falasse, qual seria a primeira frase dela?',
    'Se o seu celular pudesse reclamar de você, o que ele diria?',
    'O que tem de verdade dentro da Área 51?',
    'O que os dinossauros estavam fazendo quando caiu o meteoro?',
    'Qual seria a primeira lei se uma criança fosse presidente?',
    'O que o fantasma da sua casa faz durante o dia?',
    'Qual é o segredo que o Papai Noel não conta para ninguém?',
    'O que a Cinderela fez com o outro sapatinho?',
    'Qual é o verdadeiro motivo de o céu ser azul?',
    'O que tem no fim do arco-íris além do pote de ouro?',
    'O que um vampiro pede quando vai à lanchonete?',
    'O que um robô escreveria no diário dele?',
    'Que invenção inútil deixaria você milionário?',
    'Qual seria o título do filme da sua vida?',
    'Qual seria o nome do seu país se você fosse rei ou rainha?',
    'Que placa você colocaria na porta do seu quarto?',
    'O que não pode faltar numa mala para a Lua?',
    'O que você faria se ficasse invisível por 10 minutos?',
    'O que você faria se acordasse com 3 metros de altura?',
    'Que animal seria o pior motorista de aplicativo, e por quê?',
    'O que uma galinha diria ao atravessar a rua?',
    'Qual é o hobby secreto do Batman?',
    'O que o Homem-Aranha faz quando está gripado?',
    'Que mensagem você mandaria numa garrafa para daqui a 100 anos?',
    'Qual seria a matéria mais legal que a escola não ensina?',
    'Que monstro mora embaixo da cama do bicho-papão?',
    'Qual seria a previsão mais inútil de uma bola de cristal?',
    'O que os peixes acham dos aquários?',
    'Que regra nova deixaria o futebol muito mais engraçado?',
    'O que um pirata moderno guardaria no baú do tesouro?',
    'Qual é o pedido mais estranho que o gênio da lâmpada já ouviu?',
    'O que as plantas falam de quem esquece de regar?',
    'Que feriado novo o mundo está precisando?',
    'Qual seria o prato principal de um restaurante para monstros?',
    'O que um boneco de neve faz nas férias de verão?',
    'O que o espelho pensa quando você passa?',
    'Que nome você daria para um planeta recém-descoberto?',
  ],
  BRASIL: [
    'O que não pode faltar num churrasco de respeito?',
    'O que toda vó tem escondido no armário?',
    'O que tem de verdade no pote de sorvete da sua mãe?',
    'Qual é a frase mais falada num grupo de família?',
    'O que o tiozão do churrasco sempre fala?',
    'Qual seria o próximo sabor polêmico de pizza brasileira?',
    'Qual é o jeito mais brasileiro de consertar qualquer coisa?',
    'O que o brasileiro faz quando o avião pousa?',
    'Que item da sua casa mereceria ser tombado como patrimônio nacional?',
    'O que todo brasileiro leva da casa da mãe?',
    'Qual seria o nome de um bloco de Carnaval só da sua turma?',
    'O que você gritaria num trio elétrico?',
    'Qual seria uma nova prova para a gincana da firma?',
    'Que nova figura do folclore brasileiro está faltando?',
    'O que o Saci faz com o outro pé do sapato?',
    'O que o Curupira diria para quem joga lixo na rua?',
    'Qual seria o título da próxima novela das nove?',
    'Que frase não pode faltar numa novela mexicana?',
    'O que o narrador gritaria se você fizesse um gol?',
    'Qual é a melhor desculpa para repetir o prato?',
    'Qual é o segredo do pastel de feira?',
    'O que o vendedor de praia deveria começar a vender?',
    'Qual seria uma manchete de jornal sobre a sua rua?',
    'O que acontece de verdade na fila do banco?',
    'O que o motorista do ônibus pensa às 7 da manhã?',
    'Que produto o Brasil deveria exportar para o mundo todo?',
    'Como explicar "saudade" para um ET?',
    'Como explicar "gambiarra" para um gringo?',
    'Qual seria o prêmio mais inútil de um programa de domingo?',
    'O que não pode faltar numa festa junina?',
    'Qual seria o correio elegante mais estranho da festa junina?',
    'O que o caramelo, o vira-lata, faria se fosse prefeito?',
    'O que toda casa brasileira tem e ninguém sabe por quê?',
    'Que gíria nova todo mundo deveria começar a usar?',
    'Qual é a primeira coisa que o brasileiro faz quando esfria 2 graus?',
    'Que dica você daria a um turista na primeira visita ao Brasil?',
    'Qual seria o ditado popular da sua família?',
    'O que a sua mãe responderia para "todo mundo vai"?',
    'Qual é o maior mico possível num karaokê?',
    'O que tem na sacola de sacolas?',
  ],
  COMPLETE: [
    'Complete: "Nunca confie em alguém que..."',
    'Complete: "Meu plano era perfeito, até que..."',
    'Complete: "Segunda-feira seria melhor se..."',
    'Complete: "A chave do sucesso é..."',
    'Complete: "Eu só saio da cama por..."',
    'Complete: "O médico me proibiu de..."',
    'Complete: "Não é o que parece, eu só estava..."',
    'Complete: "Ganhei na loteria e gastei tudo em..."',
    'Complete: "Mais vale um pássaro na mão do que..."',
    'Complete: "Quem ri por último..."',
    'Complete: "Água mole em pedra dura..."',
    'Complete: "De grão em grão, a galinha..."',
    'Complete: "Em casa de ferreiro..."',
    'Complete: "Era uma vez uma princesa que odiava..."',
    'Complete: "Procura-se: perdi meu(minha)..."',
    'Complete: "Atenção, passageiros: hoje o voo terá..."',
    'Complete: "Vende-se casa. Motivo:..."',
    'Complete: "Meu maior talento escondido é..."',
    'Complete: "O segredo da minha beleza é..."',
    'Complete: "O chefe me chamou na sala e disse..."',
    'Complete: "A professora chorou quando viu..."',
    'Complete: "Hoje a aula foi cancelada por causa de..."',
    'Complete: "Fui expulso do cinema porque..."',
    'Complete: "Meu cachorro comeu..."',
    'Complete: "Se eu fosse um super-herói, meu ponto fraco seria..."',
    'Complete: "O mundo vai acabar quando..."',
    'Complete: "O amor é como..."',
    'Complete: "A vida é como uma caixa de..."',
    'Complete: "Todo mundo finge que gosta de..."',
    'Complete: "Eu voltaria no tempo só para..."',
    'Complete: "Ninguém me avisou que ser adulto era..."',
    'Complete: "A receita da felicidade leva..."',
    'Complete: "Abri a porta e dei de cara com..."',
    'Complete: "Última notícia: cientistas descobrem que..."',
    'Complete: "Se tamanho fosse documento, eu seria..."',
    'Complete: "Meu travesseiro sabe que eu..."',
    'Complete: "Parem tudo! Alguém acabou de..."',
    'Complete: "Troco meu irmão por..."',
    'Complete: "O Wi-Fi caiu e a família descobriu que..."',
    'Complete: "Na minha lápide vai estar escrito..."',
  ],
  COTIDIANO: [
    'Qual é a melhor desculpa para chegar atrasado?',
    'Qual é a melhor desculpa para não lavar a louça?',
    'Qual é a melhor desculpa para sair de uma festa chata?',
    'Qual é a melhor desculpa para não atender o telefone?',
    'Qual é o jeito mais estranho de acordar alguém?',
    'O que você diz quando esquece o nome da pessoa?',
    'O que todo mundo faz, mas ninguém admite?',
    'O que você faria com 5 minutos a mais por dia?',
    'Qual é o som mais irritante do mundo?',
    'Qual é a coisa mais inútil que alguém pode colecionar?',
    'O que não se deve fazer dentro de um elevador cheio?',
    'O que não se deve levar para um piquenique?',
    'O que não se deve dizer para a sogra?',
    'O que ninguém deveria postar nas redes sociais?',
    'O que as meias fazem quando somem na máquina de lavar?',
    'Qual é a primeira coisa que você salvaria num apocalipse zumbi?',
    'Qual seria o seu grito de guerra?',
    'Qual seria a sua frase de efeito num reality show?',
    'Que conselho terrível você daria para um amigo?',
    'Que conselho você daria para o seu eu de 5 anos?',
    'Que matéria deveria existir para ensinar a ser adulto?',
    'Qual é o maior mistério da sua casa?',
    'O que se passa na cabeça de quem acorda às 5 da manhã feliz?',
    'Como perder um amigo em apenas uma frase?',
    'Como deixar uma reunião chata muito mais divertida?',
    'Como convencer alguém a emprestar o carregador?',
    'Como transformar uma segunda-feira em sexta?',
    'Que aplicativo está faltando no mundo?',
    'O que deveria ter um botão de "pular introdução"?',
    'Que barulho deveria tocar quando alguém conta uma piada ruim?',
    'Qual seria o seu prêmio se existisse um Oscar da preguiça?',
    'Que mensagem você jamais deveria mandar no grupo errado?',
    'O que você diria se fosse pego falando sozinho?',
    'Qual é a coisa mais assustadora para encontrar na geladeira?',
    'O que não pode faltar no seu kit de sobrevivência?',
    'Qual seria a regra número 1 da sua casa?',
    'Como você descreveria a internet para alguém de 1800?',
    'Qual é o pior momento para ter um ataque de riso?',
    'O que escrever no bilhete do biscoito da sorte?',
    'Que nome você daria para o seu mau humor?',
  ],
};

export const SECRET_QUESTIONS: readonly SecretQuestion[] = SECRET_PACKS.flatMap((pack) =>
  QUESTION_TEXTS[pack.id].map((text, idx) => ({
    id: `${pack.id.toLowerCase()}-${idx + 1}`,
    pack: pack.id,
    text,
  })),
);

/** Sorteia uma pergunta inédita. Quando os pacotes se esgotam, evita só a última que saiu. */
export function drawSecretQuestion(
  packs: readonly SecretPackId[],
  usedIds: ReadonlySet<string>,
  lastId: string | null = null,
): SecretQuestion {
  const selected = SECRET_QUESTIONS.filter((q) => packs.includes(q.pack));
  const pool = selected.length > 0 ? selected : [...SECRET_QUESTIONS];
  const unused = pool.filter((q) => !usedIds.has(q.id));
  return fisherYatesShuffle(unused.length > 0 ? unused : pool.filter((q) => q.id !== lastId))[0];
}

/** Uma linha só, sem espaços sobrando e dentro do limite. */
export function cleanSecretAnswer(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, SECRET_ANSWER_MAX_LENGTH).trim();
}

/**
 * Cada voto vale 100. Se todo mundo que podia votar nela votou (mínimo 2 votos),
 * a resposta é unânime e ganha bônus.
 */
export function scoreSecretAnswer(
  votes: number,
  possibleVotes: number,
): { points: number; unanimous: boolean } {
  const unanimous = votes >= 2 && votes === possibleVotes;
  return {
    points: votes * SECRET_POINTS_PER_VOTE + (unanimous ? SECRET_UNANIMOUS_BONUS : 0),
    unanimous,
  };
}
