import { router } from 'expo-router';
import { useState } from 'react';

import { AuthForm } from '@/components/auth-form';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { signIn } from '@/lib/auth';
import { validateEmail } from '@/lib/validation';

export default function SignInScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string | null; password?: string | null }>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    const errors = { email: validateEmail(email), password: password ? null : 'Enter your password.' };
    setFieldErrors(errors);
    if (errors.email || errors.password) return;

    setLoading(true);
    setError(null);
    const result = await signIn(email, password);
    setLoading(false);
    // On success the session listener swaps this screen for the tabs.
    if (result.error) setError(result.error);
  }

  return (
    <AuthForm title="UniPilot" subtitle="Sign in to your semester." error={error}>
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        error={fieldErrors.email}
        placeholder="you@university.edu"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        returnKeyType="next"
      />
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        error={fieldErrors.password}
        placeholder="Password"
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={handleSubmit}
      />
      <Button title="Sign In" loading={loading} onPress={handleSubmit} />
      <Button title="Create an account" variant="plain" onPress={() => router.push('/sign-up')} />
    </AuthForm>
  );
}

