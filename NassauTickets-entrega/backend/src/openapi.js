export const openapi = { openapi: '3.0.3', info: { title: 'nassauTickets API', version: '1.0.0' }, servers: [{ url: 'http://localhost:3000' }], components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } }, paths: {
  '/api/health': { get: { summary: 'Health check', responses: { 200: { description: 'OK' } } } },
  '/api/auth/login': { post: { summary: 'Autentica atendente ou gestor', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['username','password'], properties: { username: { type:'string' }, password: { type:'string' } } } } } }, responses: { 200: { description:'JWT' }, 401:{description:'Credenciais inválidas'} } } },
  '/api/tickets': { post: { summary:'Emite senha anonimamente', requestBody:{required:true,content:{'application/json':{schema:{type:'object',required:['type'],properties:{type:{type:'string',enum:['SP','SG','SE']}}}}}},responses:{201:{description:'Senha emitida'}} } },
  '/api/tickets/next': { post:{summary:'Chama próxima senha',security:[{bearerAuth:[]}],responses:{200:{description:'Senha chamada'}}} },
  '/api/panel': { get:{summary:'Retorna últimas cinco chamadas',responses:{200:{description:'Painel'}}} },
  '/api/reports': { get:{summary:'Relatório diário ou mensal',security:[{bearerAuth:[]}],responses:{200:{description:'Relatório'}}} }
} };
