import {ensureSchema,close} from '../lib/db.mjs';
try{await ensureSchema();console.log('Database schema ready.')}finally{await close()}
