import request from 'supertest';
import app from '../../src/app';

/** Supertest bound to the Express app (no port needed). */
export const api = () => request(app);
