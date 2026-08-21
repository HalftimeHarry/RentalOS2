import PocketBase from 'pocketbase';
import { env } from '$env/dynamic/public';

export class PocketBaseProvider {
	private readonly client: PocketBase;

	constructor(url = env.PUBLIC_POCKETBASE_URL) {
		this.client = new PocketBase(url || 'http://127.0.0.1:8090');
	}

	getClient(): PocketBase {
		return this.client;
	}
}
