import { router } from 'expo-router';
import { useState } from 'react';

import { AuthForm } from '@/components/auth-form';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { signUp } from '@/lib/auth';
import { MIN_PASSWORD_LENGTH, validateEmail, validateName, validatePassword } from '@/lib/validation';

type FieldErrors = { name?: string | null; email?: string | null; password?: string | null };

export default function SignUpScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    const errors = {
      name: validateName(name),
      email: validateEmail(email),
      password: validatePassword(password),
    };
    setFieldErrors(errors);
    if (errors.name || errors.email || errors.password) return;

    setLoading(true);
    setError(null);
    const result = await signUp(name, email, password);
    setLoading(false);
    if (result.error) {
      setError(result.error);
    } else if (result.needsEmailConfirmation) {
      setNotice('Check your email to confirm your account, then sign in.');
    }
    // Otherwise the new session swaps this screen for the tabs.
  }

  if (notice) {
    return (
      <AuthForm title="Almost there" subtitle={notice}>
        <Button title="Back to Sign In" onPress={() => router.back()} />
      </AuthForm>
    );
  }

  return (
    <AuthForm title="Create Account" subtitle="Set up UniPilot for your semester." error={error}>
      <TextField
        label="Name"
        value={name}
        onChangeText={setName}
        error={fieldErrors.name}
        placeholder="Your name"
        autoComplete="name"
        textContentType="name"
        returnKeyType="next"
      />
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
        placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={handleSubmit}
      />
      <Button title="Create Account" loading={loading} onPress={handleSubmit} />
      <Button title="I already have an account" variant="plain" onPress={() => router.back()} />
    </AuthForm>
  );
}
