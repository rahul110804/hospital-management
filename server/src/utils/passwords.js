import bcrypt from "bcryptjs";

const COST = 12;
export const hashPassword = (plain) => bcrypt.hash(plain, COST);
export const verifyPassword = (plain, hash) => bcrypt.compare(plain, hash);

// Used when the email doesn't exist, so response time doesn't reveal which emails are registered.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", COST);
export const dummyCompare = (plain) => bcrypt.compare(plain, DUMMY_HASH);