import dotenv from 'dotenv';
dotenv.config();
import app from './app.js';
import { discardStale } from './service.js';
const port=Number(process.env.PORT||3000);
discardStale(); setInterval(discardStale, 60_000); // descarta senhas que sobraram (fim do expediente / dia anterior)
app.listen(port,()=>console.log(`nassauTickets API em http://localhost:${port}`));
