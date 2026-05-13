import { v4 } from 'uuid';
import { customAlphabet, nanoid } from 'nanoid';

const uuidNoDash = () => {
  return v4().replace(/-/g, '').toUpperCase();
};  

const generateReferralCode = () => {
  return customAlphabet('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz')(8);
};

const generateTicketNumber = () => {
  return customAlphabet('0123456789')(6);
};

const generateCustomerCode = (prefix: string) => {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '')
  const id = nanoid(10)
  return `${prefix}-${date}-${id.toUpperCase()}`;
};

export const generateCodeHelper = {
  uuidNoDash,
  generateReferralCode,
  generateTicketNumber,
  generateCustomerCode,
};
