import { Account } from '$lib/domain/Account';
import type { PocketBaseProvider } from '$lib/infrastructure/pocketbase/PocketBaseProvider';

export class AccountService {
	constructor(private readonly provider: PocketBaseProvider) {}

	async createAccount(name: string, email: string, password: string): Promise<Account> {
		const record = await this.provider.getClient().collection('users').create({
			name,
			email,
			password,
			passwordConfirm: password,
			role: 'renter'
		});
		await this.provider.getClient().collection('users').authWithPassword(email, password);
		return { id: record.id, name: record.name, email: record.email, role: 'renter' } as Account;
	}

	async signIn(email: string, password: string): Promise<Account> {
		const result = await this.provider
			.getClient()
			.collection('users')
			.authWithPassword(email, password);
		return new Account({
			id: result.record.id,
			name: result.record.name,
			email: result.record.email,
			role: result.record.role
		});
	}

	currentUser(): Account | null {
		const record = this.provider.getClient().authStore.record;
		return record
			? new Account({
					id: record.id,
					name: record.name,
					email: record.email,
					role: record.role
				})
			: null;
	}

	logout(): void {
		this.provider.getClient().authStore.clear();
	}
}
