export class RentalImage {
	id = '';
	rentalId = '';
	maintenanceId = '';
	expenseId = '';
	title = '';
	description = '';
	imageType = '';
	fileName = '';
	file = '';
	takenDate = '';
	created = '';
	updated = '';
	constructor(data: Partial<RentalImage> = {}) {
		Object.assign(this, data);
	}
}
