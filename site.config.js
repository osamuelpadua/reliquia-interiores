// Informe o número com código do país e DDD, apenas dígitos: 55 + DDD + número.
// Enquanto estiver vazio, os CTAs levam à seção de contato da própria página.
export const siteConfig = Object.freeze({
  // Injetado por scripts/build.mjs em todas as páginas .html do dist/ (não colar à mão nas páginas).
  gtmId: 'GTM-T5MZ47H4',
  whatsappNumber: '553384325404',
  whatsappMessage: 'Olá! Vim pelo site da Relíquia Interiores e gostaria de ser atendido por uma consultora.',
  instagramUrl: 'https://www.instagram.com/reliquiainteriores/',
  mapsUrl: 'https://www.google.com/maps/search/?api=1&query=R.%20Israel%20Pinheiro%2C%201983%20-%20S%C3%A3o%20Pedro%2C%20Governador%20Valadares%20-%20MG%2C%2035020-220',
  // CRM da Relíquia (repositório reliquia-crm). A chave é a pública (anon), a mesma que
  // vai no JavaScript do CRM: o banco só deixa ela criar lead novo, sem ler nada.
  crm: {
    url: 'https://ktglhmpbspixednwxmbl.supabase.co',
    anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt0Z2xobXBic3BpeGVkbnd4bWJsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU3NDMwNTcsImV4cCI6MjExMTMxOTA1N30.Qtjt2ZepYFENxgdlKiMJ-I9iflQ7PEYJymulXBlgIW4',
  },
});
