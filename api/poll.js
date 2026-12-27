import { createHandler } from '../lib/handler.js';
import { makeStore } from '../lib/store.js';
export default createHandler(makeStore());
