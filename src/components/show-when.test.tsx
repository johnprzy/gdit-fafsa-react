import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FafsaAppProvider } from '../context/fafsa-app-provider';
import { ShowWhen } from './show-when';
import { useField } from '../hooks/use-field';

// Drives maritalStatus through the real commit path (not a second,
// unconnected provider instance) so ShowWhen's predicate re-evaluation can
// be exercised the same way an actual RadioGroup selection would trigger it.
function MaritalStatusHarness() {
  const { commit } = useField('maritalStatus');
  return (
    <>
      <button onClick={() => commit('married')}>Marry</button>
      <button onClick={() => commit('single')}>Divorce</button>
      <ShowWhen
        when={(app) => app.maritalStatus === 'married'}
        label="Spouse information"
      >
        <p>Spouse fields</p>
      </ShowWhen>
    </>
  );
}

function getStatusRegion() {
  return document.querySelector('[role="status"]') as HTMLElement;
}

describe('ShowWhen', () => {
  it('does not render children when the predicate is false', () => {
    render(
      <FafsaAppProvider>
        <ShowWhen
          when={(app) => app.maritalStatus === 'married'}
          label="Spouse information"
        >
          <p>Spouse fields</p>
        </ShowWhen>
      </FafsaAppProvider>,
    );

    expect(screen.queryByText('Spouse fields')).not.toBeInTheDocument();
  });

  it('renders children when the predicate is true', () => {
    render(
      <FafsaAppProvider>
        <ShowWhen when={() => true} label="Always visible section">
          <p>Always visible</p>
        </ShowWhen>
      </FafsaAppProvider>,
    );

    expect(screen.getByText('Always visible')).toBeInTheDocument();
  });

  it('re-evaluates against the live draft, appearing as soon as the gating field changes', async () => {
    const user = userEvent.setup();
    render(
      <FafsaAppProvider>
        <MaritalStatusHarness />
      </FafsaAppProvider>,
    );

    expect(screen.queryByText('Spouse fields')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Marry' }));

    expect(screen.getByText('Spouse fields')).toBeInTheDocument();
  });

  it('renders a persistent, visually-hidden role="status" region with no announcement before any toggle', () => {
    render(
      <FafsaAppProvider>
        <MaritalStatusHarness />
      </FafsaAppProvider>,
    );

    const status = getStatusRegion();
    expect(status).toBeInTheDocument();
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).toHaveTextContent('');
  });

  it('announces "{label} shown" when the section appears, and "{label} hidden" when it disappears', async () => {
    const user = userEvent.setup();
    render(
      <FafsaAppProvider>
        <MaritalStatusHarness />
      </FafsaAppProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Marry' }));
    expect(getStatusRegion()).toHaveTextContent('Spouse information shown');

    await user.click(screen.getByRole('button', { name: 'Divorce' }));
    expect(getStatusRegion()).toHaveTextContent('Spouse information hidden');
  });

  it('throws when used outside a FafsaAppProvider', () => {
    expect(() =>
      render(
        <ShowWhen when={() => true} label="Content section">
          <p>Content</p>
        </ShowWhen>,
      ),
    ).toThrow('ShowWhen must be used within a FafsaAppProvider');
  });
});
