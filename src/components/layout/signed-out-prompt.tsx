import { SignInButton, SignUpButton } from "@clerk/nextjs";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/**
 * Sidebar panel for signed-out visitors.
 *
 * The original was `UnAuthenticatedSidebar`, rendered with `opacity-30` — so the one piece of
 * UI whose entire purpose is to convert a visitor into a user was drawn at 30% opacity, putting
 * its body text somewhere around 1.5:1 contrast. It also greeted first-time visitors with
 * "Welcome Back!", which is the wrong message for the only people who ever see it.
 *
 * Sign up is the primary action and sign in the secondary, matching the intent of the audience:
 * anyone who already has an account is far more likely to arrive already authenticated.
 */
export function SignedOutPrompt() {
  return (
    <Card variant="panel" padding="compact">
      <CardHeader className="pb-0">
        <CardTitle className="text-sm font-semibold">Join the conversation</CardTitle>
      </CardHeader>

      <CardContent className="space-y-3">
        <p className="text-xs leading-relaxed text-muted-foreground">
          Create an account to post, follow people and keep track of replies.
        </p>

        <div className="space-y-2">
          <SignUpButton mode="modal">
            <Button size="sm" className="w-full">
              Create account
            </Button>
          </SignUpButton>
          <SignInButton mode="modal">
            <Button size="sm" variant="outline" className="w-full">
              Sign in
            </Button>
          </SignInButton>
        </div>
      </CardContent>
    </Card>
  );
}
