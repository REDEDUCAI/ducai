// Imagens de uso livre guardadas na própria DUCAI (public/livres). A chave é o endereço de origem na Wikimedia;
// autor e licença seguem no crédito de cada imagem. O que não estiver na lista continua vindo da origem.
import mapa from './imagensLivres.json' with { type: 'json' }

export const local = (url) => (mapa[url] ? `/livres/${mapa[url]}` : url)
