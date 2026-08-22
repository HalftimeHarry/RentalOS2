import { PDFDocument, StandardFonts } from 'pdf-lib';

export type LeaseDocumentInput = {
	lessorName?: string;
	lesseeName?: string;
	propertyName?: string;
	address?: string;
	leaseDate?: string;
};

export class LeaseSigningService {
	async createLeaseDocument({
		lessorName = 'Lessor',
		lesseeName = '',
		propertyName = 'Rental Property',
		address = 'Property address pending',
		leaseDate = new Date().toISOString().slice(0, 10)
	}: LeaseDocumentInput = {}): Promise<File> {
		console.debug('[LeaseSigningService] Creating lease PDF template.');
		const pdf = await PDFDocument.create();
		const page = pdf.addPage([612, 792]);
		const font = await pdf.embedFont(StandardFonts.Helvetica);
		const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
		const margin = 56;
		const lines = [
			'Residential Lease Agreement',
			'',
			`Property: ${propertyName}`,
			`Address: ${address}`,
			`Lease Date: ${leaseDate}`,
			'',
			`Lessor: ${lessorName}`,
			`Lessee: ${lesseeName || ''}`,
			'',
			'Please review and complete the lease document.'
		];
		let y = 720;
		for (const line of lines) {
			page.drawText(line, {
				font:
					line === 'Residential Lease Agreement' ||
					line.startsWith('Property:') ||
					line.startsWith('Address:') ||
					line.startsWith('Lease Date:') ||
					line.startsWith('Lessor:') ||
					line.startsWith('Lessee:')
						? bold
						: font,
				x: margin,
				y,
				size: line === 'Residential Lease Agreement' ? 22 : 14
			});
			y -= 24;
		}
		const bytes = await pdf.save();
		const buffer = new ArrayBuffer(bytes.byteLength);
		new Uint8Array(buffer).set(bytes);
		return new File([buffer], 'lease-template.pdf', { type: 'application/pdf' });
	}
}
