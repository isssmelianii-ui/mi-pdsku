// Daftar user untuk belajar. Password semua akun: rahasia123
// Yang disimpan adalah hash bcrypt, bukan password aslinya.
export const users = [
  {
    id: 1,
    username: 'budi',
    name: 'Budi Santoso',
    role: 'customer',
    passwordHash: '$2b$10$IaNj4ZeecRRwfwJY4jq1m.rF5dvVKn42nrYJwjJb64wmmf8BxqwRC',
  },
  {
    id: 2,
    username: 'siti',
    name: 'Siti Rahma',
    role: 'customer',
    passwordHash: '$2b$10$Siq5ZTeU1L3whEnfeM2C1OME5rB9/k3UyCD/zae2jsLL04ZW5P5ly',
  },
  {
    id: 3,
    username: 'admin',
    name: 'Admin Toko',
    role: 'admin',
    passwordHash: '$2b$10$5PVcPq2kvmFBzfCwuFvSJeA5aiW2SDMu9/VLSK3iY3HZw8XpFA5di',
  },
]

export function findUser(username) {
  return users.find((user) => user.username === username)
}
