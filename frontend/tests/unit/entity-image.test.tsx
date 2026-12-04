import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EntityImage } from '@/components/common/EntityImage';
import { DotsLoader, Spinner } from '@/components/ui/Spinner';

describe('EntityImage', () => {
  it('shows a placeholder when there is no image yet', () => {
    render(<EntityImage kind="product" />);
    expect(screen.getByRole('img', { name: 'No product image' })).toBeInTheDocument();
  });

  it('shows the picture when there is an address', () => {
    render(<EntityImage src="/media/tee.jpg" alt="Basic Tee" kind="product" />);
    expect(screen.getByRole('img', { name: 'Basic Tee' })).toHaveAttribute('src', '/media/tee.jpg');
  });

  it('falls back to the placeholder when the picture cannot load', () => {
    render(<EntityImage src="/media/broken.jpg" alt="Basic Tee" kind="outlet" />);
    fireEvent.error(screen.getByRole('img', { name: 'Basic Tee' }));
    expect(screen.getByRole('img', { name: 'No outlet image' })).toBeInTheDocument();
  });

  it('tries a new address again after a failed one', () => {
    const { rerender } = render(<EntityImage src="/media/broken.jpg" alt="Tee" />);
    fireEvent.error(screen.getByRole('img', { name: 'Tee' }));
    rerender(<EntityImage src="/media/ok.jpg" alt="Tee" />);
    expect(screen.getByRole('img', { name: 'Tee' })).toHaveAttribute('src', '/media/ok.jpg');
  });
});

describe('loaders', () => {
  it('a spinner is hidden from screen readers unless it has a label', () => {
    const { container, rerender } = render(<Spinner />);
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    rerender(<Spinner label="Saving" />);
    expect(screen.getByRole('status', { name: 'Saving' })).toBeInTheDocument();
  });

  it('the dots loader is decorative', () => {
    const { container } = render(<DotsLoader />);
    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true');
  });
});
