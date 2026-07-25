import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FafsaAppProvider } from '../context/fafsa-app-provider';
import { RadioGroup } from './radio-group';

function renderMaritalStatusGroup() {
  return render(
    <FafsaAppProvider>
      <RadioGroup
        keypath="maritalStatus"
        legend="Marital status"
        options={[
          { value: 'single', label: 'Single' },
          { value: 'married', label: 'Married' },
        ]}
      />
    </FafsaAppProvider>,
  );
}

describe('RadioGroup', () => {
  it('renders a group with both options unchecked and no visible error', () => {
    renderMaritalStatusGroup();

    expect(
      screen.getByRole('radiogroup', { name: 'Marital status' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Single' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Married' })).not.toBeChecked();
    expect(
      screen.getByText((_, element) => element?.id === 'maritalStatus-error'),
    ).toHaveTextContent('');
  });

  it('selecting an option checks it and commits immediately, with no error shown', async () => {
    const user = userEvent.setup();
    renderMaritalStatusGroup();

    await user.click(screen.getByRole('radio', { name: 'Married' }));

    expect(screen.getByRole('radio', { name: 'Married' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Single' })).not.toBeChecked();
    expect(document.getElementById('maritalStatus-error')).toHaveTextContent(
      '',
    );
  });

  it('selecting the other option switches the selection (mutually exclusive)', async () => {
    const user = userEvent.setup();
    renderMaritalStatusGroup();

    await user.click(screen.getByRole('radio', { name: 'Married' }));
    await user.click(screen.getByRole('radio', { name: 'Single' }));

    expect(screen.getByRole('radio', { name: 'Single' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Married' })).not.toBeChecked();
  });

  it('leaving the group without selecting anything surfaces the REQUIRED error on blur', async () => {
    const user = userEvent.setup();
    renderMaritalStatusGroup();

    // Tab into the group and back out without pressing Space/Enter on
    // either radio, so nothing gets selected — only focus moves through.
    await user.tab();
    await user.tab();
    await user.tab();

    const errorSpan = document.getElementById('maritalStatus-error');
    expect(errorSpan).toHaveTextContent('Marital status is required.');
    expect(errorSpan).toHaveAttribute('aria-live', 'polite');
  });

  it('each option is individually associated with its own label, not sharing one', () => {
    renderMaritalStatusGroup();

    expect(screen.getAllByLabelText('Single')).toHaveLength(1);
    expect(screen.getAllByLabelText('Married')).toHaveLength(1);
  });

  it('sets aria-required on the group (not the individual options, which role="radio" doesn\'t support) and shows a "Required" hint next to the legend, not the options', () => {
    renderMaritalStatusGroup();

    const group = screen.getByRole('radiogroup', { name: 'Marital status' });
    expect(group).toHaveAttribute('aria-required', 'true');
    expect(screen.getByRole('radio', { name: 'Single' })).not.toHaveAttribute(
      'aria-required',
    );

    const legend = group.querySelector('legend');
    expect(legend).toHaveTextContent('Marital statusRequired');
    // The hint is a child of the legend itself, not a sibling sitting in
    // front of the row of radio options.
    expect(screen.getByText('Required').parentElement).toBe(legend);
  });
});
