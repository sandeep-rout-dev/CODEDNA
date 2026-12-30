/// <reference types="vite/client" />
/** The folder of the engine files; its name changes with their content. */
declare const __VENDOR__: string;
/** How many bytes each of them has. */
declare const __SIZES__: Record<string, number>;
/** Whether people can sign up and log in; see vite.config.ts. */
declare const __ACCOUNTS__: boolean;
/** Whether clearer wording by an AI is offered: see vite.config.ts. */
declare const __WORDING__: boolean;
