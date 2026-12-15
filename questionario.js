import { siteConfig } from './site.config.js?v=3';

/* ============================================================
   Questionário de contato → CRM + WhatsApp
   ------------------------------------------------------------
   Os botões com [data-whatsapp] abrem um questionário curto, em
   etapas. Ao enviar, o lead entra no CRM da Relíquia (Supabase,
   chave pública: o banco só deixa esta chave CRIAR um lead novo,
   sem responsável e sem campos internos; ela não lê nada) e a
   conversa continua no WhatsApp das consultoras.

   Se este arquivo não carregar, os botões seguem abrindo o
   WhatsApp direto (script.js configura o href deles).
   ============================================================ */

const crm = siteConfig.crm || {};
const whatsappNumber = (siteConfig.whatsappNumber || '').replace(/\D/g, '');

/* Os mesmos nomes de "Ambientes" do CRM (PRODUTOS em crm-data.js):
   o lead chega já etiquetado, sem ninguém redigitar. */
const AMBIENTES = [
  'Móveis soltos e estofados',
  'Sala de TV',
  'Sala de visita',
  'Sala de jantar',
  'Móveis para quarto',
  'Casa ou apartamento completo',
  'Área gourmet',
  'Peças decorativas',
  'Home office',
  'Área comercial e consultórios',
  'Corporativo',
];

/* O momento define a prioridade no CRM: quem está com obra ou mudança
   marcada precisa de resposta antes de quem só está pesquisando. */
const MOMENTOS = [
  { texto: 'Estou construindo ou reformando', prioridade: 'alta' },
  { texto: 'Vou me mudar para um imóvel novo', prioridade: 'alta' },
  { texto: 'Quero renovar um ou mais ambientes', prioridade: 'media' },
  { texto: 'Por enquanto, estou buscando inspiração', prioridade: 'baixa' },
];

/* ---------- De onde a pessoa veio ---------- */

/* Guardado na sessão: a pessoa pode navegar ou recarregar antes de
   preencher. Link novo com parâmetro substitui o conjunto inteiro. */
const CHAVES_ORIGEM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
  'gclid', 'gbraid', 'wbraid', 'gad_source', 'gad_campaignid', 'fbclid'];
const visita = (() => {
  const url = new URLSearchParams(location.search);
  const doLink = {};
  let temAlgum = false;
  for (const k of CHAVES_ORIGEM) {
    const v = (url.get(k) || '').replace(/\s+/g, ' ').trim().slice(0, 200);
    if (v) { doLink[k] = v; temAlgum = true; }
  }
  try {
    if (temAlgum) sessionStorage.setItem('reliquia_visita', JSON.stringify(doLink));
    else return JSON.parse(sessionStorage.getItem('reliquia_visita') || '{}');
  } catch { /* navegação privada sem sessionStorage */ }
  return doLink;
})();

/* Mesmas etiquetas de "Origem" do CRM (ORIGENS em crm-data.js). Sem
   nenhuma pista, a visita conta como busca no Google, que é como a
   maior parte das pessoas chega a um site institucional. */
function origemDaVisita() {
  const fonte = (visita.utm_source || '').toLowerCase();
  const meio = (visita.utm_medium || '').toLowerCase();
  const veioDe = document.referrer.toLowerCase();
  const pago = visita.fbclid || /cpc|paid|ads?$|pago/.test(meio);
  if (/facebook|instagram|meta|^fb$|^ig$/.test(fonte) && pago) return 'Tráfego pago · Meta';
  if (visita.fbclid) return 'Tráfego pago · Meta';
  if (/instagram|^ig$/.test(fonte) || /instagram\.com/.test(veioDe)) return 'Instagram orgânico';
  return 'Google';
}

/* Clique em anúncio do Google entra sempre como "Google Ads", que é o
   nome usado no filtro de campanha do CRM. O utm_campaign (no Google,
   em geral um ID numérico) continua nas respostas do formulário. */
function campanhaDaVisita() {
  if (visita.gclid || visita.gbraid || visita.wbraid || visita.gad_source) return 'Google Ads';
  return visita.utm_campaign || '—';
}

/* ---------- Telefone ---------- */

/* Mesma regra do CRM (crm-store.js › normalizarWhatsapp): o número
   precisa ser gravado igual dos dois lados para a busca achar o lead. */
function normalizarWhatsapp(valor) {
  const d = String(valor || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.length >= 12 && d.startsWith('55')) return d;
  if (d.length === 10 || d.length === 11) return '55' + d;
  return d;
}

function mascararTelefone(valor) {
  const d = String(valor || '').replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/* ---------- Envio ---------- */

function enviarParaCRM(lead) {
  if (!/^https:\/\//.test(crm.url || '') || !crm.anonKey) return Promise.resolve();
  return fetch(crm.url.replace(/\/$/, '') + '/rest/v1/leads', {
    method: 'POST',
    keepalive: true, // a página vai para o WhatsApp logo depois; o envio não pode morrer junto
    headers: {
      apikey: crm.anonKey,
      Authorization: 'Bearer ' + crm.anonKey,
      'Content-Type': 'application/json',
      // Obrigatório: a chave pública não lê; pedir a linha de volta faria o banco recusar.
      Prefer: 'return=minimal',
    },
    body: JSON.stringify(lead),
  }).then(r => {
    if (!r.ok) return r.text().then(t => console.warn('[CRM] lead não gravado (' + r.status + '):', t));
  }).catch(e => console.warn('[CRM] lead não gravado:', e));
}

function linkDoWhatsapp(dados) {
  const linhas = [
    'Olá! Vim pelo site da Relíquia Interiores.',
    `Meu nome é ${dados.nome}.`,
    dados.ambientes.length ? `Ambientes: ${dados.ambientes.join(', ')}.` : '',
    dados.momento ? `Momento: ${dados.momento}.` : '',
    dados.cidade ? `Cidade: ${dados.cidade}.` : '',
  ].filter(Boolean);
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(linhas.join('\n'))}`;
}

/* ---------- Interface ---------- */

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const PASSOS = [
  { id: 'inicio' },
  { id: 'nome' },
  { id: 'contato' },
  { id: 'momento' },
  { id: 'ambientes' },
  { id: 'cidade' },
  { id: 'fim' },
];

const dialog = document.createElement('dialog');
dialog.className = 'quiz';
dialog.setAttribute('aria-labelledby', 'quizTitulo0');
dialog.innerHTML = `
  <button type="button" class="quiz-fechar" data-quiz-fechar aria-label="Fechar">×</button>
  <img class="quiz-logo" src="assets/svg/logo.svg" alt="Relíquia Interiores" width="147" height="47">
  <div class="quiz-progresso" aria-hidden="true"><span></span></div>
  <form class="quiz-form" novalidate>
    <input type="text" name="site" class="quiz-isca" tabindex="-1" autocomplete="off" aria-hidden="true">

    <section class="quiz-passo quiz-abertura" data-passo="0">
      <h2 id="quizTitulo0">Todo ambiente começa com uma <em>conversa</em>.</h2>
      <p class="quiz-texto">Para a nossa consultora preparar o seu atendimento, conte um pouco sobre o seu projeto. Leva menos de um minuto.</p>
      <div class="quiz-acoes quiz-acoes-centro"><button type="button" class="quiz-botao" data-quiz-avancar>Começar</button></div>
    </section>

    <section class="quiz-passo" data-passo="1" hidden>
      <p class="quiz-sobre">Para começar</p>
      <h2 id="quizTitulo1">Como podemos te <em>chamar</em>?</h2>
      <label class="sr-only" for="quizNome">Seu nome</label>
      <input class="quiz-campo" id="quizNome" name="nome" type="text" autocomplete="name" maxlength="120" placeholder="Seu nome">
      <p class="quiz-erro" role="alert"></p>
      <div class="quiz-acoes"><button type="button" class="quiz-voltar" data-quiz-voltar>Voltar</button><button type="button" class="quiz-botao" data-quiz-avancar>Continuar</button></div>
    </section>

    <section class="quiz-passo" data-passo="2" hidden>
      <p class="quiz-sobre">Contato</p>
      <h2 id="quizTitulo2">Qual é o seu <em>WhatsApp</em>?</h2>
      <p class="quiz-texto">É por ele que a nossa consultora vai continuar o seu atendimento.</p>
      <label class="quiz-rotulo" for="quizWhatsapp">WhatsApp com DDD</label>
      <input class="quiz-campo" id="quizWhatsapp" name="whatsapp" type="tel" inputmode="tel" autocomplete="tel-national" placeholder="(33) 99999-9999">
      <label class="quiz-rotulo" for="quizEmail">E-mail <span>(opcional)</span></label>
      <input class="quiz-campo" id="quizEmail" name="email" type="email" inputmode="email" autocomplete="email" maxlength="160" placeholder="seuemail@exemplo.com">
      <p class="quiz-erro" role="alert"></p>
      <div class="quiz-acoes"><button type="button" class="quiz-voltar" data-quiz-voltar>Voltar</button><button type="button" class="quiz-botao" data-quiz-avancar>Continuar</button></div>
    </section>

    <section class="quiz-passo" data-passo="3" hidden>
      <p class="quiz-sobre">Seu momento</p>
      <h2 id="quizTitulo3">Em que momento está o seu <em>projeto</em>?</h2>
      <p class="quiz-texto">Assim a consultora entende a sua urgência e prepara o atendimento certo.</p>
      <fieldset class="quiz-opcoes">
        <legend class="sr-only">Seu momento</legend>
        ${MOMENTOS.map((m, i) => `<label class="quiz-opcao"><input type="radio" name="momento" value="${esc(m.texto)}" data-prioridade="${m.prioridade}"><span>${esc(m.texto)}</span></label>`).join('')}
      </fieldset>
      <p class="quiz-erro" role="alert"></p>
      <div class="quiz-acoes"><button type="button" class="quiz-voltar" data-quiz-voltar>Voltar</button><button type="button" class="quiz-botao" data-quiz-avancar>Continuar</button></div>
    </section>

    <section class="quiz-passo" data-passo="4" hidden>
      <p class="quiz-sobre">Seu projeto</p>
      <h2 id="quizTitulo4">Quais ambientes você quer <em>planejar</em>?</h2>
      <p class="quiz-texto">Pode marcar mais de um.</p>
      <fieldset class="quiz-opcoes quiz-opcoes-grade">
        <legend class="sr-only">Ambientes</legend>
        ${AMBIENTES.map(a => `<label class="quiz-opcao quiz-opcao-marcar"><input type="checkbox" name="ambientes" value="${esc(a)}"><span>${esc(a)}</span></label>`).join('')}
      </fieldset>
      <p class="quiz-erro" role="alert"></p>
      <div class="quiz-acoes"><button type="button" class="quiz-voltar" data-quiz-voltar>Voltar</button><button type="button" class="quiz-botao" data-quiz-avancar>Continuar</button></div>
    </section>

    <section class="quiz-passo" data-passo="5" hidden>
      <p class="quiz-sobre">Último passo</p>
      <h2 id="quizTitulo5">Em qual <em>cidade</em> você está?</h2>
      <p class="quiz-texto">Nosso showroom fica em Governador Valadares (MG). Saber onde você está ajuda a consultora a planejar o seu atendimento.</p>
      <label class="sr-only" for="quizCidade">Sua cidade</label>
      <input class="quiz-campo" id="quizCidade" name="cidade" type="text" autocomplete="address-level2" maxlength="80" placeholder="Sua cidade">
      <p class="quiz-erro" role="alert"></p>
      <div class="quiz-acoes"><button type="button" class="quiz-voltar" data-quiz-voltar>Voltar</button><button type="submit" class="quiz-botao">Enviar</button></div>
    </section>

    <section class="quiz-passo quiz-abertura" data-passo="6" hidden>
      <h2 id="quizTitulo6">Tudo <em>certo</em>!</h2>
      <p class="quiz-texto">Seus dados já foram enviados para a nossa consultora. Para continuar o seu atendimento, vamos te levar para o WhatsApp.</p>
      <p class="quiz-contagem" aria-live="polite"></p>
      <div class="quiz-acoes quiz-acoes-centro"><a class="quiz-botao" data-quiz-whatsapp href="#" target="_blank" rel="noopener noreferrer">Abrir o WhatsApp agora</a></div>
    </section>
  </form>`;
document.body.append(dialog);

const form = dialog.querySelector('form');
const secoes = [...dialog.querySelectorAll('.quiz-passo')];
const barra = dialog.querySelector('.quiz-progresso span');
let atual = 0;
let contagem = null;

function erro(texto) {
  const alvo = secoes[atual].querySelector('.quiz-erro');
  if (alvo) alvo.textContent = texto || '';
  return !texto;
}

function validar(passo) {
  const f = form.elements;
  if (passo === 1) {
    if (f.nome.value.trim().length < 2) { f.nome.focus(); return erro('Digite o seu nome.'); }
  }
  if (passo === 2) {
    const n = normalizarWhatsapp(f.whatsapp.value).length;
    if (n < 12 || n > 13) { f.whatsapp.focus(); return erro('Confira o WhatsApp com DDD. Ex.: (33) 99999-9999'); }
    const email = f.email.value.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { f.email.focus(); return erro('Confira o e-mail, ou deixe em branco.'); }
  }
  if (passo === 3 && !form.querySelector('[name=momento]:checked')) return erro('Escolha a opção mais próxima do seu momento.');
  if (passo === 4 && !form.querySelector('[name=ambientes]:checked')) return erro('Marque pelo menos um ambiente.');
  if (passo === 5 && form.elements.cidade.value.trim().length < 2) { form.elements.cidade.focus(); return erro('Digite a sua cidade.'); }
  return erro('');
}

function mostrar(passo) {
  atual = passo;
  secoes.forEach((s, i) => { s.hidden = i !== passo; });
  dialog.setAttribute('aria-labelledby', 'quizTitulo' + passo);
  barra.style.transform = `scaleX(${passo / (PASSOS.length - 1)})`;
  dialog.classList.toggle('quiz-comecou', passo > 0);
  const foco = secoes[passo].querySelector('.quiz-campo, input:checked, .quiz-opcao input, .quiz-botao');
  if (foco) foco.focus({ preventScroll: true });
}

function avancar() {
  if (atual > 0 && !validar(atual)) return;
  mostrar(Math.min(atual + 1, PASSOS.length - 2));
}

function abrir(ev) {
  if (ev) ev.preventDefault();
  if (atual === PASSOS.length - 1) { form.reset(); clearInterval(contagem); mostrar(0); }
  if (!dialog.open) dialog.showModal();
  document.body.classList.add('dialog-open');
  mostrar(atual);
}

function fechar() {
  clearInterval(contagem);
  dialog.close();
}
dialog.addEventListener('close', () => {
  document.body.classList.remove('dialog-open');
  if (atual === PASSOS.length - 1) { form.reset(); mostrar(0); }
});

dialog.addEventListener('click', ev => {
  if (ev.target === dialog || ev.target.closest('[data-quiz-fechar]')) return fechar();
  if (ev.target.closest('[data-quiz-avancar]')) return avancar();
  if (ev.target.closest('[data-quiz-voltar]')) { erro(''); mostrar(Math.max(atual - 1, 0)); }
});

// Momento: uma escolha só; avança sozinho para poupar um clique.
form.addEventListener('change', ev => {
  if (ev.target.name === 'momento') { erro(''); setTimeout(avancar, 220); }
  if (ev.target.name === 'ambientes') erro('');
});

form.elements.whatsapp.addEventListener('input', ev => { ev.target.value = mascararTelefone(ev.target.value); });

// Enter avança em vez de enviar o formulário no meio do caminho.
form.addEventListener('keydown', ev => {
  if (ev.key !== 'Enter' || ev.target.tagName === 'BUTTON' || ev.target.tagName === 'A') return;
  ev.preventDefault();
  if (atual === 5) form.requestSubmit();
  else avancar();
});

form.addEventListener('submit', ev => {
  ev.preventDefault();
  if (!validar(5)) return;
  const f = form.elements;
  const momento = form.querySelector('[name=momento]:checked');
  const dados = {
    nome: f.nome.value.trim().replace(/\s+/g, ' ').slice(0, 120),
    whatsapp: normalizarWhatsapp(f.whatsapp.value),
    email: f.email.value.trim().toLowerCase(),
    momento: momento.value,
    ambientes: [...form.querySelectorAll('[name=ambientes]:checked')].map(i => i.value),
    cidade: f.cidade.value.trim().replace(/\s+/g, ' ').slice(0, 80),
  };

  if (!f.site.value) { // campo-isca: robô preenche, pessoa não vê
    const respostas = {
      formulario: 'Questionário do site',
      momento: dados.momento,
      cidade: dados.cidade,
      ambientes: dados.ambientes.join(', '),
      pagina: location.origin + location.pathname,
    };
    for (const k of CHAVES_ORIGEM) if (visita[k]) respostas[k] = visita[k];
    if (document.referrer) respostas.referrer = document.referrer.slice(0, 300);

    enviarParaCRM({
      nome: dados.nome,
      whatsapp: dados.whatsapp,
      email: dados.email || '', // a coluna não aceita null: vazio é "sem e-mail"
      origem: origemDaVisita(),
      campanha: campanhaDaVisita(),
      pagina_origem: 'Site institucional',
      produto_interesse: dados.ambientes[0] || '',
      produtos_interesse: dados.ambientes,
      respostas_formulario: respostas,
      prioridade: momento.dataset.prioridade || 'media',
      proxima_abordagem: 'Primeiro contato. Lead chegou pelo questionário do site.',
      // Etapa e status são exigidos pela política do banco; o resto fica no padrão.
      etapa: 'novo',
      status: 'ativo',
    });

    // Conversão para o Google Tag Manager.
    (window.dataLayer = window.dataLayer || []).push({ event: 'generate_lead', form_name: 'questionario_site' });
  }

  const url = linkDoWhatsapp(dados);
  dialog.querySelector('[data-quiz-whatsapp]').href = url;
  mostrar(PASSOS.length - 1);

  // Na mesma aba: abrir outra janela depois de uma espera seria bloqueado como pop-up.
  let restam = 4;
  const texto = dialog.querySelector('.quiz-contagem');
  const tique = () => {
    restam -= 1;
    if (restam > 0) { texto.textContent = `Abrindo em ${restam}…`; return; }
    clearInterval(contagem);
    texto.textContent = 'Abrindo o WhatsApp…';
    location.href = url;
  };
  tique();
  contagem = setInterval(tique, 1000);
});

// Quem clicou no link da conversa não precisa do redirecionamento automático.
dialog.querySelector('[data-quiz-whatsapp]').addEventListener('click', () => clearInterval(contagem));

/* Todos os botões de contato abrem o questionário. Com Ctrl/⌘ ou o botão
   do meio, o navegador segue o link direto para o WhatsApp. */
if (/^\d{10,15}$/.test(whatsappNumber)) {
  document.addEventListener('click', ev => {
    const link = ev.target.closest('[data-whatsapp]');
    if (!link || ev.button !== 0 || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return;
    abrir(ev);
  });
  if (location.hash === '#fale-com-a-gente') abrir();
}
