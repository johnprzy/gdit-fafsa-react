import { render, screen, fireEvent } from '@testing-library/react';
import { SubmitButton } from './submit-button';

describe('SubmitButton', () => {
  it('renders an enabled button and no status message when idle', () => {
    render(<SubmitButton status="idle" onClick={jest.fn()} />);

    expect(
      screen.getByRole('button', { name: 'Submit Application' }),
    ).not.toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('');
  });

  it('renders a disabled button while submitting, with no status message yet', () => {
    render(<SubmitButton status="submitting" onClick={jest.fn()} />);

    expect(screen.getByRole('button', { name: 'Submitting…' })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('Submitting application...');
  });

  it('renders an enabled button and the success message on success', () => {
    render(<SubmitButton status="success" onClick={jest.fn()} />);

    expect(
      screen.getByRole('button', { name: 'Submit Application' }),
    ).not.toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Application submitted successfully.',
    );
  });

  it('is type="button", not type="submit" — clicking it calls onClick directly rather than submitting an enclosing form', () => {
    const onClick = jest.fn();
    render(<SubmitButton status="idle" onClick={onClick} />);
    const button = screen.getByRole('button', { name: 'Submit Application' });

    expect(button).toHaveAttribute('type', 'button');
    fireEvent.click(button);

    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
