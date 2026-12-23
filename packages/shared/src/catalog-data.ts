import {
  AdedonhaCategoryItem,
  AdedonhaRoomSettings,
  CatalogBootstrapResponse,
  DifficultyLevel,
  ImpostorRoomSettings,
  ImpostorWordPair,
  WhoAmIDeck,
} from './types';

function makeDeck(
  slug: string,
  name: string,
  description: string,
  emoji: string,
  colorHex: string,
  words: string[],
  difficulty: DifficultyLevel = 'EASY',
): WhoAmIDeck {
  return {
    id: `deck-${slug}`,
    slug,
    name,
    description,
    emoji,
    colorHex,
    cards: words.map((text, idx) => ({
      id: `card-${slug}-${idx + 1}`,
      text,
      difficulty,
    })),
  };
}

const whoAmIDecks: WhoAmIDeck[] = [
  makeDeck(
    'churrasco-comidas',
    'Churrasco & Comidas BR',
    'Clássicos da grelha, do boteco e do almoço de domingo',
    '🍖',
    '#F97316',
    [
      'Picanha', 'Pão de Alho', 'Coração de Galinha', 'Farofa', 'Vinagrete',
      'Linguiça Toscana', 'Coxinha', 'Pastel de Feira', 'Feijoada', 'Açaí na Tigela',
      'Pão de Queijo', 'Brigadeiro', 'Caipirinha', 'Churrasco Grego', 'Espetinho de Queijo',
      'Mandioca Frita', 'Bolo de Cenoura', 'Pudim de Leite', 'Cachorro-Quente', 'Tapioca',
      'Cuscuz Nordestino', 'Torresmo', 'Caldo de Cana', 'Guaraná', 'Moqueca',
      'Estrogonofe', 'Lasanha', 'Pipoca de Cinema', 'Paçoca', 'Sorvete de Casquinha',
    ],
  ),
  makeDeck(
    'cultura-resenha-br',
    'Cultura & Resenha BR',
    'Coisas que só quem viveu no Brasil reconhece na hora',
    '🇧🇷',
    '#22C55E',
    [
      'Chinelada da Mãe', 'Carreta Furacão', 'Pipa no Poste', 'Motoboy Buzinando', 'Tio do Pavê',
      'Fura-Fila', 'Churrasco na Laje', 'Samba de Roda', 'Bloco de Carnaval', 'Karaokê Desafinado',
      'Cachorro Caramelo', 'Áudio de 5 Minutos', 'Boleto Vencido', 'Grupo da Família', 'Festa Junina',
      'Piscininha de Plástico', 'Pelada de Domingo', 'Gol de Bicicleta', 'Novela das Nove', 'Papai Noel no Calor',
      'Fila do Pão', 'Piscina de Bolinha', 'Brinquedo Pula-Pula', 'Sexta-Feira 13', 'Feriado Prolongado',
      'Trânsito na Chuva', 'Ventilador Turbo', 'Chuveiro Queimado', 'Marmita na Mochila', 'Cadeira de Praia',
    ],
  ),
  makeDeck(
    'animais',
    'Animais',
    'Da fazenda à selva — perfeito para mímica e imitação',
    '🦁',
    '#EAB308',
    [
      'Capivara', 'Leão', 'Elefante', 'Pinguim', 'Macaco',
      'Jacaré', 'Canguru', 'Girafa', 'Cobra', 'Coruja',
      'Tucano', 'Baleia', 'Tubarão', 'Polvo', 'Golfinho',
      'Cavalo', 'Galo', 'Pato', 'Vaca', 'Porco',
      'Preguiça', 'Onça-Pintada', 'Tamanduá', 'Arara', 'Flamingo',
      'Tartaruga', 'Sapo', 'Gato', 'Borboleta', 'Camelo',
    ],
  ),
  makeDeck(
    'filmes-series',
    'Filmes & Séries',
    'Sucessos do cinema, da TV e dos streamings',
    '🎬',
    '#8B5CF6',
    [
      'Harry Potter', 'Homem-Aranha', 'Batman', 'Shrek', 'Vingadores',
      'Titanic', 'O Rei Leão', 'Toy Story', 'Velozes e Furiosos', 'Star Wars',
      'Jurassic Park', 'Coringa', 'Barbie', 'De Volta para o Futuro', 'Avatar',
      'Procurando Nemo', 'Minions', 'Round 6', 'La Casa de Papel', 'Stranger Things',
      'Chaves', 'Todo Mundo Odeia o Chris', 'Friends', 'The Office', 'Naruto',
      'Dragon Ball Z', 'One Piece', 'Tropa de Elite', 'Cidade de Deus', 'O Auto da Compadecida',
    ],
  ),
  makeDeck(
    'musica-celebridades',
    'Música & Celebridades',
    'Artistas, ícones e personagens famosos na roda',
    '🎤',
    '#EC4899',
    [
      'Anitta', 'Ivete Sangalo', 'Zeca Pagodinho', 'Alcione', 'Roberto Carlos',
      'Gusttavo Lima', 'Marília Mendonça', 'Thiaguinho', 'Gilberto Gil', 'Caetano Veloso',
      'Neymar', 'Ronaldinho Gaúcho', 'Pelé', 'Ayrton Senna', 'Marta',
      'Silvio Santos', 'Faustão', 'Xuxa', 'Ana Maria Braga', 'Rodrigo Faro',
      'Michael Jackson', 'Beyoncé', 'Freddie Mercury', 'Shakira', 'Bob Marley',
      'Elvis Presley', 'Taylor Swift', 'Bruno Mars', 'Cristiano Ronaldo', 'Lionel Messi',
    ],
  ),
  makeDeck(
    'objetos-lugares',
    'Objetos & Lugares',
    'Tudo o que você usa, vê ou visita no dia a dia',
    '🧭',
    '#06B6D4',
    [
      'Chuveiro Elétrico', 'Controle Remoto', 'Liquidificador', 'Micro-ondas', 'Air Fryer',
      'Aspirador de Pó', 'Guarda-Chuva', 'Escova de Dentes', 'Travesseiro', 'Espelho',
      'Violão', 'Bateria', 'Bicicleta', 'Elevador', 'Semáforo',
      'Praia', 'Aeroporto', 'Hospital', 'Supermercado', 'Acampamento',
      'Cinema', 'Academia', 'Padaria', 'Farmácia', 'Zoológico',
      'Estádio de Futebol', 'Shopping', 'Cachoeira', 'Montanha-Russa', 'Karaokê',
    ],
  ),
];

function makePairs(category: string, pairs: [string, string][], difficulty: DifficultyLevel = 'MEDIUM'): ImpostorWordPair[] {
  const slug = category.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-');
  return pairs.map(([citizenWord, impostorWord], idx) => ({
    id: `imp-${slug}-${idx + 1}`,
    category,
    citizenWord,
    impostorWord,
    difficulty,
  }));
}

const impostorPairs: ImpostorWordPair[] = [
  ...makePairs('Churrasco', [
    ['Picanha', 'Alcatra'],
    ['Fraldinha', 'Contrafilé'],
    ['Linguiça Toscana', 'Linguiça Calabresa'],
    ['Pão de Alho', 'Pão com Queijo'],
    ['Vinagrete', 'Farofa'],
    ['Carvão', 'Lenha'],
    ['Churrasqueira', 'Grelha'],
    ['Coração de Galinha', 'Asinha de Frango'],
  ]),
  ...makePairs('Comidas & Bebidas', [
    ['Coxinha', 'Quibe'],
    ['Pastel', 'Empada'],
    ['Pizza', 'Esfiha'],
    ['Hambúrguer', 'Cachorro-Quente'],
    ['Brigadeiro', 'Beijinho'],
    ['Açaí', 'Sorvete'],
    ['Café', 'Cappuccino'],
    ['Caipirinha', 'Mojito'],
    ['Feijoada', 'Virado à Paulista'],
    ['Pipoca', 'Batata Chips'],
  ]),
  ...makePairs('Praia & Verão', [
    ['Protetor Solar', 'Bronzeador'],
    ['Guarda-Sol', 'Barraca de Camping'],
    ['Cadeira de Praia', 'Rede'],
    ['Chinelo', 'Sandália'],
    ['Prancha de Surfe', 'Caiaque'],
    ['Água de Coco', 'Limonada'],
    ['Biquíni', 'Maiô'],
  ]),
  ...makePairs('Futebol & Esportes', [
    ['Pênalti', 'Falta'],
    ['Goleiro', 'Zagueiro'],
    ['Cartão Amarelo', 'Cartão Vermelho'],
    ['Futsal', 'Futebol de Areia'],
    ['Estádio', 'Ginásio'],
    ['Vôlei', 'Futevôlei'],
    ['Natação', 'Polo Aquático'],
  ]),
  ...makePairs('Lugares', [
    ['Cinema', 'Teatro'],
    ['Hospital', 'Farmácia'],
    ['Padaria', 'Confeitaria'],
    ['Supermercado', 'Feira Livre'],
    ['Aeroporto', 'Rodoviária'],
    ['Shopping', 'Galeria'],
    ['Biblioteca', 'Livraria'],
    ['Academia', 'Pista de Corrida'],
  ]),
  ...makePairs('Objetos', [
    ['Travesseiro', 'Almofada'],
    ['Espelho', 'Vidro'],
    ['Garfo', 'Colher'],
    ['Violão', 'Cavaquinho'],
    ['Bicicleta', 'Patinete'],
    ['Relógio de Pulso', 'Pulseira'],
    ['Guarda-Chuva', 'Capa de Chuva'],
    ['Fone de Ouvido', 'Caixa de Som'],
  ]),
  ...makePairs('Animais', [
    ['Leão', 'Tigre'],
    ['Cachorro', 'Lobo'],
    ['Gato', 'Pantera'],
    ['Jacaré', 'Crocodilo'],
    ['Abelha', 'Vespa'],
    ['Coruja', 'Águia'],
    ['Baleia', 'Tubarão'],
    ['Pinguim', 'Foca'],
  ]),
  ...makePairs('Profissões & Festas', [
    ['Médico', 'Enfermeiro'],
    ['Bombeiro', 'Policial'],
    ['DJ', 'Cantor'],
    ['Aniversário', 'Casamento'],
    ['Carnaval', 'Festa Junina'],
    ['Astronauta', 'Piloto de Avião'],
  ]),
];

const adedonhaCategoryNames: { name: string; isDefault: boolean }[] = [
  { name: 'Nome', isDefault: true },
  { name: 'Animal', isDefault: true },
  { name: 'Comida', isDefault: true },
  { name: 'CEP (Lugar)', isDefault: true },
  { name: 'Objeto', isDefault: true },
  { name: 'Cor', isDefault: true },
  { name: 'Profissão', isDefault: false },
  { name: 'Fruta', isDefault: false },
  { name: 'Minha Sogra É...', isDefault: false },
  { name: 'Filme ou Série', isDefault: false },
  { name: 'Marca', isDefault: false },
  { name: 'Parte do Corpo', isDefault: false },
  { name: 'Carro / Veículo', isDefault: false },
  { name: 'Banda ou Cantor', isDefault: false },
  { name: 'Personagem', isDefault: false },
  { name: 'Time de Futebol', isDefault: false },
  { name: 'Esporte', isDefault: false },
  { name: 'Tem no Churrasco', isDefault: false },
  { name: 'Tem na Geladeira', isDefault: false },
  { name: 'Tem na Praia', isDefault: false },
  { name: 'Tem na Escola', isDefault: false },
  { name: 'Tem no Banheiro', isDefault: false },
  { name: 'Coisa de Rico', isDefault: false },
  { name: 'Coisa de Pobre', isDefault: false },
  { name: 'Desculpa de Atraso', isDefault: false },
  { name: 'Doce ou Sobremesa', isDefault: false },
  { name: 'Bebida', isDefault: false },
  { name: 'Instrumento Musical', isDefault: false },
  { name: 'Brinquedo ou Jogo', isDefault: false },
  { name: 'Palavra em Inglês', isDefault: false },
  { name: 'Adjetivo', isDefault: false },
  { name: 'Verbo', isDefault: false },
  { name: 'Flor ou Planta', isDefault: false },
  { name: 'Roupa ou Acessório', isDefault: false },
  { name: 'App / Rede Social', isDefault: false },
  { name: 'Famoso', isDefault: false },
];

const adedonhaCategories: AdedonhaCategoryItem[] = adedonhaCategoryNames.map((item, idx) => ({
  id: `cat-${idx + 1}`,
  name: item.name,
  isDefault: item.isDefault,
}));

export const DEFAULT_CATALOG: CatalogBootstrapResponse = {
  contentVersion: '2026.12.1',
  whoAmIDecks,
  impostorPairs,
  adedonhaCategories,
};

export const IMPOSTOR_CATEGORIES: string[] = Array.from(
  new Set(impostorPairs.map((pair) => pair.category)),
);

export const DEFAULT_IMPOSTOR_SETTINGS: ImpostorRoomSettings = {
  variant: 'CLASSIC',
  category: 'ALL',
  numImpostors: 1,
  showCategoryToImpostor: true,
  discussionSeconds: 180,
  eliminationMode: 'SINGLE_SHOT',
};

export const DEFAULT_ADEDONHA_SETTINGS: AdedonhaRoomSettings = {
  selectedCategories: adedonhaCategories.filter((c) => c.isDefault).map((c) => c.name),
  alphabetMode: 'CLASSIC_BR',
  totalRounds: 5,
  roundTimeLimitSeconds: 120,
};
