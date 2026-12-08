// Best-effort extraction of passport/visa fields from OCR text.
// Prefers MRZ (machine-readable zone) parsing when present since it is
// standardized and far more reliable than free-text keyword matching.

const cleanMrzLine = (line) => line.replace(/\s+/g, '').toUpperCase();

const MRZ_LINE_RE = /^[A-Z0-9<]{28,44}$/;

const findMrzLines = (text) =>
    text
        .split('\n')
        .map(cleanMrzLine)
        .filter((line) => MRZ_LINE_RE.test(line));

// MRZ dates are YYMMDD. There is no century marker, so this heuristic treats
// years more than 10 years in the future as 19xx (birth dates) and the rest
// as 20xx — good enough for demo-grade extraction.
const mrzDateToIso = (yymmdd) => {
    if (!yymmdd || !/^\d{6}$/.test(yymmdd)) return '';
    const yy = parseInt(yymmdd.slice(0, 2), 10);
    const mm = yymmdd.slice(2, 4);
    const dd = yymmdd.slice(4, 6);
    if (mm === '00' || dd === '00' || mm > '12' || dd > '31') return '';
    const currentYY = new Date().getFullYear() % 100;
    const century = yy > currentYY + 10 ? 1900 : 2000;
    return `${century + yy}-${mm}-${dd}`;
};

const parseMrzNameField = (field) => {
    const [surname, given] = field.split('<<');
    return {
        surname: (surname || '').replace(/</g, ' ').trim(),
        given: (given || '').replace(/</g, ' ').trim(),
    };
};

const extractPassportFromMrz = (lines) => {
    for (let i = 0; i < lines.length - 1; i++) {
        const l1 = lines[i];
        const l2 = lines[i + 1];
        if (!/^P[A-Z<]/.test(l1) || l1.length < 30 || l2.length < 28) continue;
        const countryCode = l1.slice(2, 5).replace(/</g, '');
        const { surname, given } = parseMrzNameField(l1.slice(5));
        const passportNumber = l2.slice(0, 9).replace(/</g, '');
        const nationality = l2.slice(10, 13).replace(/</g, '');
        const dob = mrzDateToIso(l2.slice(13, 19));
        const expiry = mrzDateToIso(l2.slice(21, 27));
        if (!passportNumber && !surname) continue;
        return {
            passportType: 'P',
            passportCountryCode: countryCode,
            passportNumber,
            passportSurname: surname,
            passportGivenName: given,
            passportNationality: nationality,
            passportDateOfBirth: dob,
            passportExpiry: expiry,
            passportIssueCountry: countryCode,
        };
    }
    return null;
};

const extractVisaFromMrz = (lines) => {
    for (let i = 0; i < lines.length - 1; i++) {
        const l1 = lines[i];
        const l2 = lines[i + 1];
        if (!/^V[A-Z<]/.test(l1) || l1.length < 30 || l2.length < 20) continue;
        const countryCode = l1.slice(2, 5).replace(/</g, '');
        const visaNumber = l2.slice(0, 9).replace(/</g, '');
        const expiry = mrzDateToIso(l2.slice(21, 27));
        if (!visaNumber) continue;
        return {
            visaNumber,
            visaIssueCountry: countryCode,
            visaExpiry: expiry,
        };
    }
    return null;
};

// Normalizes dd/mm/yyyy, dd-mm-yyyy, dd.mm.yyyy (also 2-digit years) to yyyy-mm-dd for <input type="date">.
const normalizeDateToIso = (raw) => {
    if (!raw) return '';
    const m = raw.trim().match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
    if (!m) return '';
    let [, d, mo, y] = m;
    if (y.length === 2) {
        const currentYY = new Date().getFullYear() % 100;
        y = String((parseInt(y, 10) > currentYY + 10 ? 1900 : 2000) + parseInt(y, 10));
    }
    d = d.padStart(2, '0');
    mo = mo.padStart(2, '0');
    if (Number(mo) < 1 || Number(mo) > 12 || Number(d) < 1 || Number(d) > 31) return '';
    return `${y}-${mo}-${d}`;
};

const DATE_RE = '(\\d{1,2}[\\/\\-.]\\d{1,2}[\\/\\-.]\\d{2,4})';
const WORDS_RE = '([A-Z][A-Z\\s\'\\-]{1,40})';

// Ordered field:pattern list for free-text fallback (documents without a usable MRZ, e.g. visa stamps/letters).
const KEYWORD_PATTERNS = [
    ['passportNumber', new RegExp(`passport\\s*(?:no\\.?|number)\\s*[:\\-]?\\s*([A-Z0-9]{6,9})`, 'i')],
    ['passportSurname', new RegExp(`surname\\s*[:\\-]?\\s*${WORDS_RE}`, 'i')],
    ['passportGivenName', new RegExp(`given\\s*name[s]?\\s*[:\\-]?\\s*${WORDS_RE}`, 'i')],
    ['passportNationality', new RegExp(`nationality\\s*[:\\-]?\\s*${WORDS_RE}`, 'i')],
    ['passportDateOfBirth', new RegExp(`date\\s*of\\s*birth\\s*[:\\-]?\\s*${DATE_RE}`, 'i')],
    ['passportIssueDate', new RegExp(`(?:passport\\s*)?date\\s*of\\s*issue\\s*[:\\-]?\\s*${DATE_RE}`, 'i')],
    ['passportExpiry', new RegExp(`(?:passport\\s*)?date\\s*of\\s*expiry\\s*[:\\-]?\\s*${DATE_RE}`, 'i')],
    ['passportIssueCountry', new RegExp(`(?:issuing\\s*country|country\\s*of\\s*issue)\\s*[:\\-]?\\s*${WORDS_RE}`, 'i')],
    ['passportIssuingAuthority', new RegExp(`(?:issuing\\s*)?authority\\s*[:\\-]?\\s*${WORDS_RE}`, 'i')],
    ['passportPlaceOfBirth', new RegExp(`place\\s*of\\s*birth\\s*[:\\-]?\\s*${WORDS_RE}`, 'i')],
    ['visaNumber', new RegExp(`visa\\s*(?:no\\.?|number)\\s*[:\\-]?\\s*([A-Z0-9]{5,12})`, 'i')],
    ['visaType', new RegExp(`visa\\s*type\\s*[:\\-]?\\s*([A-Z0-9\\s\\-]{1,20})`, 'i')],
    ['visaIssueDate', new RegExp(`visa\\s*issue\\s*date\\s*[:\\-]?\\s*${DATE_RE}`, 'i')],
    ['visaExpiry', new RegExp(`(?:visa\\s*expiry|valid\\s*until|valid\\s*to)\\s*[:\\-]?\\s*${DATE_RE}`, 'i')],
    ['visaIssueCountry', new RegExp(`place\\s*of\\s*issue\\s*[:\\-]?\\s*${WORDS_RE}`, 'i')],
    ['visaContactNumber', new RegExp(`contact\\s*(?:no\\.?|number)\\s*[:\\-]?\\s*([+0-9\\s\\-]{6,20})`, 'i')],
    ['visaEntries', new RegExp(`(?:number\\s*of\\s*)?entries\\s*[:\\-]?\\s*(single|multiple|multi)`, 'i')],
    ['visaPurpose', new RegExp(`purpose\\s*(?:of\\s*(?:visit|travel))?\\s*[:\\-]?\\s*${WORDS_RE}`, 'i')],
];

const DATE_FIELDS = new Set([
    'passportDateOfBirth', 'passportIssueDate', 'passportExpiry',
    'visaIssueDate', 'visaExpiry',
]);

const extractByKeywords = (text) => {
    const fields = {};
    for (const [field, regex] of KEYWORD_PATTERNS) {
        const match = text.match(regex);
        if (!match) continue;
        const value = match[1].replace(/\s+/g, ' ').trim();
        if (!value) continue;
        fields[field] = DATE_FIELDS.has(field) ? normalizeDateToIso(value) || value : value;
    }
    return fields;
};

// Merges MRZ (authoritative) with keyword fallback (fills gaps only), returning
// the matched fields plus how many were found, so the caller can message the user.
export const extractDocumentFields = (ocrText) => {
    const text = ocrText || '';
    const mrzLines = findMrzLines(text);
    const passportFromMrz = extractPassportFromMrz(mrzLines) || {};
    const visaFromMrz = extractVisaFromMrz(mrzLines) || {};
    const fromKeywords = extractByKeywords(text);

    const fields = { ...fromKeywords, ...passportFromMrz, ...visaFromMrz };
    Object.keys(fields).forEach((key) => {
        if (fields[key] === '' || fields[key] === undefined || fields[key] === null) delete fields[key];
    });

    return {
        fields,
        matchedCount: Object.keys(fields).length,
        hasPassportData: Object.keys(passportFromMrz).length > 0 || Object.keys(fromKeywords).some((k) => k.startsWith('passport')),
        hasVisaData: Object.keys(visaFromMrz).length > 0 || Object.keys(fromKeywords).some((k) => k.startsWith('visa')),
    };
};
