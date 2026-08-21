export type ExpenseCategory =
	| 'repair'
	| 'maintenance'
	| 'cleaning'
	| 'delivery'
	| 'utilities'
	| 'insurance'
	| 'tax'
	| 'hoa'
	| 'appliance'
	| 'supplies'
	| 'landscaping'
	| 'pest_control'
	| 'other';
export class Expense {
	id = '';
	rentalId = '';
	vendorId = '';
	category: ExpenseCategory = 'other';
	description = '';
	amount = 0;
	expenseDate = '';
	notes = '';
	created = '';
	updated = '';
	constructor(data: Partial<Expense> = {}) {
		Object.assign(this, data);
	}
}
