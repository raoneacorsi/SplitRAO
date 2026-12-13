import { VOCABULARIO } from './category-words.js';

/* IDs persistentes; os rótulos e as cores são usados somente na apresentação. */
const dados = [
  ['food','#D97706','categoria-29','Alimentação|Alimentación|Food',[
    'groceries|categoria-28|Supermercado|Supermercado|Groceries',
    'restaurants|categoria-29|Restaurantes|Restaurantes|Restaurants',
    'snacks|category-coffee|Lanches|Meriendas|Snacks',
    'bars|category-drink|Bares e bebidas|Bares y bebidas|Bars and drinks',
    'delivery|category-delivery|Delivery|Comida a domicilio|Food delivery'
  ]],
  ['transport','#2563EB','category-car','Transporte|Transporte|Transport',[
    'fuel|category-fuel|Combustível|Combustible|Fuel',
    'rides|category-taxi|Táxi e aplicativos|Taxis y aplicaciones|Taxi and rideshare',
    'public-transit|categoria-31|Transporte público|Transporte público|Public transit',
    'parking|category-parking|Estacionamento|Estacionamiento|Parking',
    'tolls|category-toll|Pedágio|Peaje|Tolls',
    'vehicle-maintenance|category-wrench|Manutenção de veículos|Mantenimiento de vehículos|Vehicle maintenance',
    'vehicle-rental|category-rental|Aluguel de veículos|Alquiler de vehículos|Car rental'
  ]],
  ['travel','#0891B2','category-compass','Viagem|Viaje|Travel',[
    'flights|category-plane|Passagens aéreas|Pasajes aéreos|Flights',
    'lodging|category-bed|Hospedagem|Alojamiento|Lodging',
    'luggage|category-suitcase|Bagagens|Equipaje|Luggage',
    'tours|camera|Passeios e excursões|Paseos y excursiones|Tours and excursions',
    'travel-insurance|shield|Seguro viagem|Seguro de viaje|Travel insurance'
  ]],
  ['home','#059669','categoria-33','Casa|Hogar|Home',[
    'rent|category-rent|Aluguel|Alquiler|Rent',
    'condo|category-condo|Condomínio|Condominio|Condo fees',
    'furniture|category-sofa|Móveis|Muebles|Furniture',
    'appliances|category-fridge|Eletrodomésticos|Electrodomésticos|Appliances',
    'repairs|category-hammer|Reformas e manutenção|Reformas y mantenimiento|Renovation and repairs',
    'housewares|category-pan|Utensílios domésticos|Utensilios domésticos|Housewares'
  ]],
  ['bills','#64748B','category-receipt','Serviços e contas|Servicios y facturas|Services and bills',[
    'electricity|category-bolt|Energia elétrica|Electricidad|Electricity',
    'water|category-water|Água e esgoto|Agua y alcantarillado|Water and sewer',
    'gas|category-flame|Gás|Gas|Gas',
    'internet|category-wifi|Internet|Internet|Internet',
    'phone|phone|Telefonia|Telefonía|Phone service',
    'subscriptions|category-tv|TV e assinaturas|TV y suscripciones|TV and subscriptions',
    'taxes|category-tax|Taxas e impostos|Tasas e impuestos|Fees and taxes',
    'cleaning|category-broom|Limpeza|Limpieza|Cleaning'
  ]],
  ['leisure','#9333EA','category-tickets','Lazer e entretenimento|Ocio y entretenimiento|Leisure and entertainment',[
    'cinema|category-clapper|Cinema e teatro|Cine y teatro|Cinema and theater',
    'events|category-music|Shows e eventos|Conciertos y eventos|Concerts and events',
    'games|categoria-30|Jogos|Juegos|Games',
    'sports|category-ball|Esportes|Deportes|Sports',
    'parties|category-confetti|Festas|Fiestas|Parties',
    'outdoors|category-mountain|Atividades ao ar livre|Actividades al aire libre|Outdoor activities'
  ]],
  ['health','#DC2626','categoria-32','Saúde e bem-estar|Salud y bienestar|Health and wellness',[
    'medical|category-stethoscope|Consultas e exames|Consultas y exámenes|Visits and tests',
    'pharmacy|category-pill|Farmácia|Farmacia|Pharmacy',
    'health-plan|category-health-plan|Plano de saúde|Seguro médico|Health plan',
    'gym|category-dumbbell|Academia|Gimnasio|Gym',
    'personal-care|category-scissors|Beleza e cuidados pessoais|Belleza y cuidado personal|Beauty and personal care'
  ]],
  ['personal','#DB2777','category-shopping','Compras e despesas pessoais|Compras y gastos personales|Shopping and personal expenses',[
    'clothing|categoria-37|Roupas e calçados|Ropa y calzado|Clothes and shoes',
    'gifts|categoria-35|Presentes|Regalos|Gifts',
    'electronics|category-monitor|Eletrônicos|Electrónica|Electronics',
    'education|categoria-34|Educação|Educación|Education',
    'pets|categoria-39|Animais de estimação|Mascotas|Pets',
    'shopping|category-shopping|Compras diversas|Compras varias|Miscellaneous shopping'
  ]],
  ['other','#78716C','categoria-40','Outros|Otros|Other',[
    'donations|handshake|Doações|Donaciones|Donations',
    'miscellaneous|categoria-40|Outras despesas|Otros gastos|Other expenses',
    'uncategorized|category-unknown|Sem categoria|Sin categoría|Uncategorized'
  ]]
];

export const CATALOGO_CATEGORIAS = dados.map(([id, cor, icone, rotulo, linhas]) => ({
  id, cor, icone, rotulos: rotulo.split('|'),
  itens: linhas.map(linha => {
    const [chave, desenho, ...rotulos] = linha.split('|');
    return { id: 'cat:' + chave, icone: desenho, cor, rotulos };
  })
}));

export const SUBCATEGORIAS = CATALOGO_CATEGORIAS.flatMap(grupo => grupo.itens);
const porId = new Map(SUBCATEGORIAS.map(item => [item.id, item]));
export const SEM_CATEGORIA = 'cat:uncategorized';
export const subcategoria = id => porId.get(id);
export const nomeCatalogo = (item, idioma) => item.rotulos[idioma === 'es' ? 1 : idioma === 'en' ? 2 : 0];
export const normalizarCategoria = texto => String(texto ?? '').normalize('NFD')
  .replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();


export const TERMOS_CATEGORIAS = Object.fromEntries(SUBCATEGORIAS
  .filter(item => item.id !== SEM_CATEGORIA)
  .map(item => {
    const linhas = VOCABULARIO[item.id.slice(4)].split(/\r?\n/);
    return [item.id, linhas.map((linha, i) => [...new Set(
      [item.rotulos[i], ...linha.split(',')].map(normalizarCategoria).filter(Boolean)
    )])];
  }));

const nomesExatos = new Map(SUBCATEGORIAS.flatMap(item =>
  item.rotulos.map(rotulo => [normalizarCategoria(rotulo), item.id])));

// Expressões completas explícitas vencem empates com marcadores de entrega.
const termosExatos = new Map();
for (const [id, listas] of Object.entries(TERMOS_CATEGORIAS)) {
  for (const termo of new Set(listas.flat())) {
    if (!termo.includes(' ')) continue;
    if (!termosExatos.has(termo)) termosExatos.set(termo, id);
    else if (termosExatos.get(termo) !== id) termosExatos.set(termo, null);
  }
}

const porPrimeiraPalavra = new Map();
const marcadoresDelivery = new Set(['ifood', 'rappi', 'aiqfome', 'doordash', 'glovo', 'deliveroo', 'pedidosya']);
for (const [id, listas] of Object.entries(TERMOS_CATEGORIAS)) {
  for (const termo of new Set(listas.flat())) {
    if (/^\d+$/.test(termo)) continue;
    const partes = termo.split(' ');
    const primeira = partes[0];
    if (termo === 'gas') continue; // R?tulo exato, mas amb?guo em frases sem contexto.
    const regras = porPrimeiraPalavra.get(primeira) ?? [];
    const peso = marcadoresDelivery.has(termo) ? 2 : partes.length;
    regras.push({ id, partes, peso });
    porPrimeiraPalavra.set(primeira, regras);
  }
}

// Flex?es correntes em portugu?s, espanhol e ingl?s. Cada candidato precisa
// coincidir com uma palavra completa do ?ndice.
function radicais(palavra) {
  if (palavra.length < 4) return [];
  const candidatas = [];
  if (palavra.endsWith('oes') || palavra.endsWith('aes')) candidatas.push(palavra.slice(0, -3) + 'ao');
  if (palavra.endsWith('ais') || palavra.endsWith('eis') || palavra.endsWith('ois')) candidatas.push(palavra.slice(0, -2) + 'l');
  if (palavra.endsWith('ies')) candidatas.push(palavra.slice(0, -3) + 'y');
  if (palavra.endsWith('ces')) candidatas.push(palavra.slice(0, -3) + 'z');
  if (palavra.endsWith('es')) candidatas.push(palavra.slice(0, -2));
  if (palavra.endsWith('s')) candidatas.push(palavra.slice(0, -1));
  return candidatas;
}

export function detectarCategoriaAutomatica(descricao) {
  const texto = normalizarCategoria(descricao);
  if (nomesExatos.has(texto)) return nomesExatos.get(texto);
  if (termosExatos.get(texto)) return termosExatos.get(texto);
  if (!texto) return SEM_CATEGORIA;
  const palavras = texto.split(' ');
  const variantes = palavras.map(radicais);
  const candidatas = new Set();
  let melhor = 0;
  for (const [i, palavra] of palavras.entries()) {
    for (const inicio of [palavra, ...variantes[i]]) {
      for (const regra of porPrimeiraPalavra.get(inicio) ?? []) {
        const n = regra.partes.length;
        if (i + n > palavras.length) continue;
        const coincide = regra.partes.every((parte, p) =>
          palavras[i + p] === parte || variantes[i + p].includes(parte));
        if (!coincide) continue;
        const exata = regra.partes.every((parte, p) => palavras[i + p] === parte);
        const nota = regra.peso * 3 + Number(exata);
        if (nota < melhor) continue;
        if (nota > melhor) { melhor = nota; candidatas.clear(); }
        candidatas.add(regra.id);
      }
    }
  }
  return candidatas.size === 1 ? candidatas.values().next().value : SEM_CATEGORIA;
}

// Cada linha associa o destino aos rótulos PT, EN e ES do Splitwise e suas variantes.
const gruposSplitwise = [
  ['Casa;Home;Hogar', [
    'rent|Aluguel;Rent;Alquiler',
    'pets|Animais de estimação;Pets;Mascotas',
    'electronics|Eletrônicos;Electronics;Electrónica;Electrónicos',
    'miscellaneous|Empréstimo;Loan;Préstamo',
    'repairs|Manutenção;Maintenance;Mantenimiento',
    'furniture|Móveis;Furniture;Muebles',
    'housewares|Produtos de limpeza;Cleaning supplies;Household supplies;Productos de limpieza;Artículos de limpieza;Artículos del hogar',
    'repairs|Serviços;Services;Servicios;Home services;Servicios del hogar'
  ]],
  ['Comidas e bebidas;Comida e bebida;Food and drink;Food & drink;Comida y bebida;Comidas y bebidas', [
    'bars|Bebidas alcoólicas;Liquor;Alcohol;Bebidas alcohólicas',
    'restaurants|Jantar fora;Dining out;Eating out;Comer fora;Comer fuera;Cenar fuera;Salir a cenar;Salir a comer;Comida fuera',
    'groceries|Mercado;Groceries;Supermercado;Comestibles;Abarrotes'
  ]],
  ['Entretenimento;Entertainment;Entretenimiento', [
    'sports|Esportes;Sports;Deportes',
    'cinema|Filmes;Movies;Películas;Cine',
    'games|Jogos;Games;Juegos',
    'events|Música;Music'
  ]],
  ['Sem categoria;Uncategorized;Sin categoría', []],
  ['Serviços públicos;Utilities;Servicios públicos;Servicios básicos', [
    'water|Água;Water',
    'gas|Aquecimento/gás;Heat/gas;Heating/gas;Calefacción/gas;Calefacción y gas;Gas;Gás',
    'electricity|Eletricidade;Electricity;Electricidad',
    'cleaning|Limpeza;Cleaning;Limpieza',
    'cleaning|Lixo;Trash;Garbage;Basura;Residuos',
    'internet|TV/telefone/internet;TV/phone/internet;TV/teléfono/internet;Televisión/teléfono/internet'
  ]],
  ['Transporte;Transportation;Transport', [
    'flights|Avião;Plane;Avión',
    'sports|Bicicleta;Bicycle;Bike',
    'vehicle-maintenance|Carro;Car;Coche;Auto;Automóvil',
    'fuel|Combustível;Gas/fuel;Fuel;Combustible;Gasolina/combustível;Gasolina/combustible',
    'parking|Estacionamento;Parking;Aparcamiento;Estacionamiento',
    'lodging|Hotel;Hotéis;Hoteles',
    'public-transit|Ônibus/trem;Bus/train;Autobús/tren;Bus y tren;Ônibus e trem;Autobús y tren',
    'rides|Táxi;Taxi'
  ]],
  ['Vida;Life', [
    'education|Creche;Childcare;Child care;Guardería;Cuidado infantil;Cuidado de niños',
    'medical|Despesas médicas;Medical expenses;Gastos médicos;Gastos sanitarios',
    'education|Educação;Education;Educación',
    'taxes|Impostos;Taxes;Impuestos',
    'gifts|Presentes;Gifts;Regalos',
    'miscellaneous|Seguro;Seguros;Insurance',
    'clothing|Vestuário;Clothing;Ropa;Vestimenta'
  ]]
];

const genericosSplitwise = new Set([
  '', 'Geral', 'General', 'Outros', 'Other', 'Others', 'Otros', 'Otro',
  'Outras despesas', 'Other expenses', 'Otros gastos',
  'Sem categoria', 'Uncategorized', 'Uncategorised', 'Sin categoría', 'Sin categorizar',
  SEM_CATEGORIA
].map(normalizarCategoria));
const porCategoriaSplitwise = new Map();
const porGrupoSplitwise = new Map();
for (const [grupos, linhas] of gruposSplitwise) {
  const filhas = new Map();
  for (const grupo of grupos.split(';')) porGrupoSplitwise.set(normalizarCategoria(grupo), filhas);
  for (const linha of linhas) {
    const [id, rotulos] = linha.split('|');
    for (const rotulo of rotulos.split(';')) {
      const chave = normalizarCategoria(rotulo);
      filhas.set(chave, 'cat:' + id);
      porCategoriaSplitwise.set(chave, 'cat:' + id);
    }
  }
}

export function converterCategoriaSplitwise(categoria, descricao, registrarLacuna) {
  const rotulo = typeof categoria === 'object' && categoria !== null ? categoria.name ?? categoria.id : categoria;
  const origem = normalizarCategoria(rotulo);
  if (genericosSplitwise.has(origem)) {
    return detectarCategoriaAutomatica(descricao);
  }
  const direta = porCategoriaSplitwise.get(origem);
  if (direta) return direta;

  // Qualificação de categoria em alguns arquivos. Barras dentro de um rótulo
  // específico já são tratadas pelo mapa direto acima.
  for (const [grupo, filhas] of porGrupoSplitwise) {
    if (!origem.startsWith(grupo + ' ')) continue;
    const subcategoria = origem.slice(grupo.length + 1);
    if (genericosSplitwise.has(subcategoria)) return detectarCategoriaAutomatica(descricao);
    const destino = filhas.get(subcategoria);
    if (destino) return destino;
  }

  registrarLacuna?.();
  return SEM_CATEGORIA;
}
