import { render, screen } from '@testing-library/react';
import App from './App';

describe('App', () => {
  it('renders the FAFSA application form heading', () => {
    render(<App />);
    expect(
      screen.getByRole('heading', { name: /fafsa application form/i }),
    ).toBeInTheDocument();
  });
});
