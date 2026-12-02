import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Plus } from 'lucide-react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button, Dialog, Table } from '@/components/ui';

describe('Button', () => {
  afterEach(() => {
    cleanup();
  });

  it('memanggil onClick saat aktif dan tidak sedang loading', () => {
    const handleClick = vi.fn();
    render(<Button onClick={handleClick}>Simpan</Button>);

    const tombol = screen.getByRole('button', { name: 'Simpan' });
    expect(tombol).toBeEnabled();
    fireEvent.click(tombol);
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('menonaktifkan klik, menyetel aria-busy, dan menampilkan teks loading saat loading=true', () => {
    const handleClick = vi.fn();
    render(
      <Button loading loadingText="Menyimpan…" onClick={handleClick}>
        Simpan
      </Button>,
    );

    const tombol = screen.getByRole('button', { name: /Menyimpan…/i });
    expect(tombol).toBeDisabled();
    expect(tombol).toHaveAttribute('aria-busy', 'true');
    fireEvent.click(tombol);
    expect(handleClick).not.toHaveBeenCalled();
  });

  it('merender ikon SVG dan teks children langsung di dalam button inline-flex tanpa span pembungkus', () => {
    render(
      <Button>
        <Plus className="h-4 w-4" aria-hidden="true" />
        <span>Anggota Baru</span>
      </Button>,
    );

    const tombol = screen.getByRole('button', { name: /Anggota Baru/i });
    const anakLangsung = Array.from(tombol.children);
    expect(anakLangsung).toHaveLength(2);
    expect(anakLangsung[0]?.tagName.toLowerCase()).toBe('svg');
    expect(anakLangsung[1]?.tagName.toLowerCase()).toBe('span');
    expect(anakLangsung[1]?.textContent).toBe('Anggota Baru');
  });

  it('merender Dialog dengan atribut data-size sesuai prop size', () => {
    render(
      <Dialog open onClose={vi.fn()} title="Dialog Uji" size="lg">
        <p>Isi dialog besar</p>
      </Dialog>,
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('data-size', 'lg');
    expect(screen.getByText('Isi dialog besar')).toBeInTheDocument();
  });

  it('merender Table dengan scroll internal, tanpa tombol Sebelumnya/Berikutnya, dan mendukung tombol Muat lainnya', () => {
    const onLoadMore = vi.fn();
    render(
      <Table
        caption="Tabel uji"
        columns={[
          { key: 'kode', header: 'Kode', render: (row: { id: number; kode: string }) => row.kode },
        ]}
        rows={[{ id: 1, kode: 'KKP-2026-001' }]}
        rowKey={(row) => row.id}
        totalCount={25}
        itemLabel="anggota"
        hasNextPage
        onLoadMore={onLoadMore}
      />,
    );

    expect(screen.queryByRole('button', { name: /sebelumnya/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /berikutnya/i })).not.toBeInTheDocument();
    expect(screen.getByText(/menampilkan/i)).toHaveTextContent('Menampilkan 1 dari 25 anggota');

    const tombolMuat = screen.getByRole('button', { name: /muat lainnya/i });
    fireEvent.click(tombolMuat);
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });
});
