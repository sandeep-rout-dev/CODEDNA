/** The letter that stands for a person. */
export const initial = ({ name, email }: { name: string; email: string }) => ([...name.trim()][0] ?? email[0]).toUpperCase();
