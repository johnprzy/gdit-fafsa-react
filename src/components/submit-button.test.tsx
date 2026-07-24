import { render, screen } from '@testing-library/react';
import { SubmitButton } from './submit-button';

describe('SubmitButton', () => {
  it('renders an enabled button and no status message when idle', () => {
    render(<SubmitButton status="idle" />);

    expect(
      screen.getByRole('button', { name: 'Submit Application' }),
    ).not.toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('');
  });

  it('renders a disabled button while submitting, with no status message yet', () => {
    render(<SubmitButton status="submitting" />);

    expect(screen.getByRole('button', { name: 'Submitting…' })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('');
  });

  it('renders an enabled button and the success message on success', () => {
    render(<SubmitButton status="success" />);

    expect(
      screen.getByRole('button', { name: 'Submit Application' }),
    ).not.toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Application submitted successfully.',
    );
  });
});
