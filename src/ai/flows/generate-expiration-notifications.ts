'use server';

/**
 * @fileOverview This file defines a Genkit flow for generating notifications about expiring and expired inventory items.
 *
 * generateExpirationNotifications - A function that generates notifications summarizing expiring and expired items.
 * GenerateExpirationNotificationsInput - The input type for the generateExpirationNotifications function.
 * GenerateExpirationNotificationsOutput - The return type for the generateExpirationNotifications function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateExpirationNotificationsInputSchema = z.object({
  expiringItems: z.array(
    z.object({
      name: z.string().describe('The name of the item.'),
      expirationDate: z.string().describe('The expiration date of the item (ISO format).'),
      quantity: z.number().describe('The quantity of the item.'),
    })
  ).describe('A list of items that are expiring soon.'),
  expiredItems: z.array(
    z.object({
      name: z.string().describe('The name of the item.'),
      expirationDate: z.string().describe('The expiration date of the item (ISO format).'),
      quantity: z.number().describe('The quantity of the item.'),
    })
  ).describe('A list of items that have already expired.'),
});
export type GenerateExpirationNotificationsInput = z.infer<typeof GenerateExpirationNotificationsInputSchema>;

const GenerateExpirationNotificationsOutputSchema = z.object({
  notificationMessage: z.string().describe('A notification message summarizing the expiring and expired items.'),
});
export type GenerateExpirationNotificationsOutput = z.infer<typeof GenerateExpirationNotificationsOutputSchema>;

export async function generateExpirationNotifications(input: GenerateExpirationNotificationsInput): Promise<GenerateExpirationNotificationsOutput> {
  return generateExpirationNotificationsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generateExpirationNotificationsPrompt',
  input: {schema: GenerateExpirationNotificationsInputSchema},
  output: {schema: GenerateExpirationNotificationsOutputSchema},
  prompt: `You are an inventory management assistant. Your goal is to generate a concise and informative notification message summarizing expiring and expired items.

Here are the items that are expiring soon:
{{#if expiringItems}}
  {{#each expiringItems}}
    - {{quantity}} of {{name}} (expires on {{expirationDate}})
  {{/each}}
{{else}}
  No items are expiring soon.
{{/if}}

Here are the items that have already expired:
{{#if expiredItems}}
  {{#each expiredItems}}
    - {{quantity}} of {{name}} (expired on {{expirationDate}})
  {{/each}}
{{else}}
  No items have expired.
{{/if}}

Generate a single message summarizing the above information. The message should be clear and actionable. Avoid unnecessary details.
`,
});

const generateExpirationNotificationsFlow = ai.defineFlow(
  {
    name: 'generateExpirationNotificationsFlow',
    inputSchema: GenerateExpirationNotificationsInputSchema,
    outputSchema: GenerateExpirationNotificationsOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
