import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import PocketBase from 'pocketbase';
import { parse } from 'csv-parse/sync';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
process.loadEnvFile?.(resolve(root, '.env'));

const tenantPath = resolve(root, 'temp/2728 B Street #102_Tenant_Info.xlsx - Tenant_Info.csv');
const pocketBaseUrl = (
	process.env.POCKETBASE_URL ??
	process.env.PUBLIC_POCKETBASE_URL ??
	''
).replace(/\/$/, '');

if (!pocketBaseUrl) {
	throw new Error('Set POCKETBASE_URL or PUBLIC_POCKETBASE_URL in .env before running the tenant seed.');
}

const readCsv = async (path) =>
	parse(await readFile(path, 'utf8'), {
		columns: true,
		skip_empty_lines: true,
		bom: true,
		relax_column_count: true
	});

const clean = (value) => value?.trim() ?? '';
const money = (value) => Number.parseFloat(clean(value).replace(/[$,]/g, '')) || 0;
const isoDate = (value) => {
	if (!value) return '';
	const [month, day, year] = value.split('/');
	return year ? `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}` : value;
};
const splitName = (value) => {
	const parts = clean(value).split(/\s+/);
	return { firstName: parts.shift() ?? '', lastName: parts.join(' ') };
};
const todayIso = () => new Date().toISOString().slice(0, 10);

const getLeaseStatus = (rawStatus, startDate, endDate) => {
	const normalized = clean(rawStatus).toLowerCase();
	const today = todayIso();
	if (normalized.includes('pending')) return 'upcoming';
	if (normalized.includes('month') || normalized.includes('mtm')) return 'month_to_month';
	if (normalized.includes('expired') || (endDate && endDate < today)) return 'expired';
	if (startDate && startDate > today) return 'upcoming';
	return 'active';
};

const buildSeed = async () => {
	const rows = await readCsv(tenantPath);
	if (!rows.length) throw new Error('No tenant rows found in the tenant CSV.');

	const latest = rows.at(-1);
	const tenant = splitName(latest.Name);
	const leaseStartDate = isoDate(latest['Move-in']);
	const leaseEndDate = isoDate(latest['Move-out']);
	const leaseStatus = getLeaseStatus(latest['Lease Status'], leaseStartDate, leaseEndDate);

	return {
		property: {
			name: '2728 B Street #102',
			address: '2728 B Street #102',
			city: 'San Diego',
			state: 'CA',
			postalCode: '92102',
			bedrooms: 2,
			bathrooms: 2,
			washer_dryer: false
		},
		rentalDetails: {
			status: 'active',
			availability: leaseStatus === 'expired' ? 'available' : 'occupied',
			tenantFirstName: tenant.firstName,
			tenantLastName: tenant.lastName,
			tenantEmail: clean(latest.Email),
			tenantPhone: clean(latest.Phone),
			emergencyContactName: '',
			emergencyContactPhone: '',
			notes: clean(latest.Issue)
		},
		lease: {
			leaseStartDate,
			leaseEndDate,
			monthlyRent: money(latest.Rent),
			securityDeposit: money(latest['Deposit Amount']),
			rentDueDay: 1,
			leaseStatus,
			rentDue: leaseStartDate
		}
	};
};

const upsertProperty = async (pb, payload) => {
	const matches = await pb.collection('property').getList(1, 20, {
		filter: `name = "${payload.name}" || address = "${payload.address}"`
	});
	if (matches.items[0]) {
		return pb.collection('property').update(matches.items[0].id, payload);
	}
	return pb.collection('property').create(payload);
};

const script = async () => {
	const pb = new PocketBase(pocketBaseUrl);
	if (process.env.POCKETBASE_LOGIN && process.env.POCKETBASE_PASS) {
		await pb.collection('_superusers').authWithPassword(
			process.env.POCKETBASE_LOGIN,
			process.env.POCKETBASE_PASS
		);
	}

	const seed = await buildSeed();
	if (process.argv.includes('--dry-run')) {
		console.log(
			JSON.stringify(
				{
					property: seed.property.name,
					tenant: `${seed.rentalDetails.tenantFirstName} ${seed.rentalDetails.tenantLastName}`,
					leaseStatus: seed.lease.leaseStatus,
					leaseStartDate: seed.lease.leaseStartDate,
					leaseEndDate: seed.lease.leaseEndDate,
					monthlyRent: seed.lease.monthlyRent
				},
				null,
				2
			)
		);
		return;
	}

	const propertyRecord = await upsertProperty(pb, seed.property);

	const rentalDetails = await pb.collection('rental_details').getFullList({
		filter: `property = "${propertyRecord.id}"`
	});
	if (!rentalDetails.length) {
		await pb.collection('rental_details').create({
			property: propertyRecord.id,
			...seed.rentalDetails
		});
	}

	const leases = await pb.collection('leases').getFullList({
		filter: `property = "${propertyRecord.id}"`
	});
	if (!leases.length) {
		await pb.collection('leases').create({
			property: propertyRecord.id,
			...seed.lease,
			important_docs: []
		});
	}

	try {
		const stray = await pb.collection('property').getList(1, 20, {
			filter: 'name = "test seed"'
		});
		for (const record of stray.items) {
			await pb.collection('property').delete(record.id);
		}
	} catch {
		// ignore
	}

	console.log(`Seeded property ${propertyRecord.id} and lease for ${propertyRecord.name} at ${pocketBaseUrl}`);
	console.log(`Lease status: ${seed.lease.leaseStatus}`);
};

try {
	await script();
} catch (error) {
	console.error(error?.message || error);
	process.exitCode = 1;
}
