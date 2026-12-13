# Development prompts

Selected prompts from the development session, edited for readability.

### Registration

Start with registration so I can try one complete flow. Use React and Tailwind for the form, Express and TypeScript for the API, and PostgreSQL for storage. Write the failing test first. Check that the account is saved as a regular user even if the request asks for admin. Once it passes, show me how to run it locally.

### Login and upcoming events

Let a registered user log in and see upcoming events. Protect the event list with a token. Try a wrong password, an expired token and a fresh account with no events. Add a past event and a future one so we can tell the date filter works. Walk through it in the browser too.

### Final walkthrough

Start with a clean checkout and follow the README like a reviewer would. Use separate organizer and customer windows. Book the same event twice and check that View receipt takes me to the right booking. Then have two customers go for the last seat. What does the second person see and can they carry on browsing? Check the saved bookings and seat count. Run the suite and build, and tell me what actually passed.
