export class Account {
	id: string;
	name: string;
	email: string;
	role: 'admin' | 'renter';

	constructor(data: Partial<Account> = {}) {
		this.id = data.id ?? '';
		this.name = data.name ?? '';
		this.email = data.email ?? '';
		this.role = data.role ?? 'renter';
	}
}
