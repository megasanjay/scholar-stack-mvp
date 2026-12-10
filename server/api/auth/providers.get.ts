/**
 * Public. Tells the login, signup and profile pages which sign-in methods are
 * set up here, so a button only shows when it can work.
 */
export default defineEventHandler(() => {
  return { orcid: orcidSignInConfig() !== null };
});
