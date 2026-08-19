#!/usr/bin/env node
/* eslint-disable no-console */
const fs = require('fs');
const path = require('path');
const { parse } = require('csv-parse/sync');

const INPUTS = [
  'Women_Mentoring_Women_Final_Matching with PF allocation_withgroups - Sheet1.csv',
  'Women_Mentoring_Women_Final_Matching with PF allocation_withgroups - Names for Certificates Mentees.csv',
];

const DATA_DIR = path.resolve(process.cwd(), 'data');
const TMP_DIR = path.resolve(process.cwd(), 'tmp');

function slugifyEmail(email: string) {
  return email.trim().toLowerCase().replace(/[^a-z0-9@.]/g, '-').replace(/@/g, '-at-');
}

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);
  if (!fs.existsSync(TMP_DIR)) fs.mkdirSync(TMP_DIR);
}

type CsvRow = Record<string, string>;

function readCsv(filePath: string, options: Record<string, unknown> = {}): CsvRow[] {
  const raw = fs.readFileSync(filePath, 'utf8');
  return parse(raw, { columns: true, skip_empty_lines: true, ...options });
}

function normalizeEmail(e: unknown) {
  if (!e) return '';
  return String(e).replace(/\s+/g, '').toLowerCase();
}

function buildIdFromEmail(email: string) {
  if (!email) return '';
  return `p-${slugifyEmail(email)}`;
}

async function main() {
  ensureDirs();

  const root = process.cwd();
  const rowsSheet1 = readCsv(path.join(root, INPUTS[0]));
  // The certificates export has a stray title row ("(YAMM) Spreadsheet used
  // for batch emailing,Certificates Mentees,,,") before the real header row.
  const rowsCert = readCsv(path.join(root, INPUTS[1]), { from_line: 2 });

  const peopleByEmail: Record<string, any> = {};
  const mentorships: any[] = [];
  const certificates: any[] = [];
  const report: { warnings: { type: string; row: CsvRow }[]; createdPeople: number; createdMentorships: number } = {
    warnings: [],
    createdPeople: 0,
    createdMentorships: 0,
  };

  // Process certificates file (mentees list with PF and status)
  for (const r of rowsCert) {
    const name = (r['Mentee name'] || r['Mentee Name'] || r['Mentee name'] || '').trim();
    const email = normalizeEmail(r['Mentee Email']);
    const pf = r['PF'] || r['PF '] || r['PF'];
    const status = r['Status'] || '';
    if (!email) {
      report.warnings.push({ type: 'missing_email', row: r });
      continue;
    }
    const id = buildIdFromEmail(email);
    if (!peopleByEmail[email]) {
      peopleByEmail[email] = { id, name, email, role: 'mentee', pf, certificateSent: status.includes('Certificate sent') };
      report.createdPeople += 1;
    } else {
      peopleByEmail[email] = { ...peopleByEmail[email], pf, certificateSent: status.includes('Certificate sent') };
    }
    certificates.push({ personId: peopleByEmail[email].id, email, status, pf });
  }

  // Process Sheet1 which has mentor/mentee pairs
  for (const r of rowsSheet1) {
    const menteeName = (r['Mentee Name'] || r['Mentee Name'] || r['Mentee Name']).trim();
    const menteeEmail = normalizeEmail(r['Mentee Email']);
    const mentorName = (r['Mentor Name'] || r['Mentor Name'] || r['Mentor Name'] || '').trim();
    const mentorEmail = normalizeEmail(r['Mentor Email']);
    const matchScore = r['Match Score'] ? Number(r['Match Score']) : null;
    const matchingCriterion = r['Matching Criterion'] || r['Matching criterion'] || '';
    const pf = r['PF'] || '';
    const group = r['Group'] || '';

    if (menteeEmail && !peopleByEmail[menteeEmail]) {
      const id = buildIdFromEmail(menteeEmail);
      peopleByEmail[menteeEmail] = { id, name: menteeName, email: menteeEmail, role: 'mentee', pf };
      report.createdPeople += 1;
    }
    if (mentorEmail && !peopleByEmail[mentorEmail]) {
      const id = buildIdFromEmail(mentorEmail);
      peopleByEmail[mentorEmail] = { id, name: mentorName, email: mentorEmail, role: 'mentor', pf: '' };
      report.createdPeople += 1;
    }

    if (!mentorEmail || !menteeEmail) {
      report.warnings.push({ type: 'missing_pair', row: r });
      continue;
    }

    mentorships.push({ id: `ms-${peopleByEmail[mentorEmail].id}-${peopleByEmail[menteeEmail].id}`, mentorId: peopleByEmail[mentorEmail].id, menteeId: peopleByEmail[menteeEmail].id, matchScore, matchingCriterion, pf, group, status: 'imported' });
    report.createdMentorships += 1;
  }

  // Write outputs
  fs.writeFileSync(path.join(DATA_DIR, 'wmw-people.json'), JSON.stringify(Object.values(peopleByEmail), null, 2));
  fs.writeFileSync(path.join(DATA_DIR, 'wmw-mentorships.json'), JSON.stringify(mentorships, null, 2));
  fs.writeFileSync(path.join(DATA_DIR, 'wmw-certificates.json'), JSON.stringify(certificates, null, 2));
  fs.writeFileSync(path.join(TMP_DIR, 'wmw-import-report.json'), JSON.stringify(report, null, 2));

  console.log('Dry-run complete. Outputs written to data/ and tmp/.');
  console.log('Report:', report);
}

void main();
