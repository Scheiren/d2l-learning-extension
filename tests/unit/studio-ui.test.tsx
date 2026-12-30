import React from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { SidePanelApp } from '../../entrypoints/sidepanel/App';

describe('SidePanel Visual Learning Studio UI Integration', () => {
  it('toggles bilingual VI / EN labels and renders Plot, Table, and Tensor/CompGraph Diagrams', async () => {
    render(<SidePanelApp />);

    // Default language is VI
    expect(
      screen.getByText(/Chọn công thức hoặc chủ đề trên trang d2l.ai/i),
    ).toBeDefined();

    // Click EN button in bilingual toggle
    fireEvent.click(screen.getByText('EN'));
    expect(
      await screen.findByText(/Select a formula, group, or topic on d2l.ai/i),
    ).toBeDefined();

    // Switch back to VI
    fireEvent.click(screen.getByText('VI'));
    expect(
      await screen.findByText(/Chọn công thức hoặc chủ đề trên trang d2l.ai/i),
    ).toBeDefined();

    // Click Calculus Derivative Demo -> renders PlotView, Sliders, TableView & Autograd DAG
    const calcBtn = screen.getByText(/1.4.1 Đạo hàm & Tiếp tuyến/i);
    fireEvent.click(calcBtn);

    expect(
      await screen.findByRole('button', { name: /📈 Đồ thị/i }),
    ).toBeDefined();
    expect(screen.getByRole('button', { name: /▤ Bảng biểu/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /⬡ Hình vẽ/i })).toBeDefined();

    // Switch to Tables tab
    fireEvent.click(screen.getByRole('button', { name: /▤ Bảng biểu/i }));
    expect(await screen.findByText(/Bảng giá trị sống/i)).toBeDefined();
    expect(screen.getByText(/Từ điển ký hiệu/i)).toBeDefined();

    // Switch to Diagrams tab -> renders Computation Graph & Tensor Grid subtabs
    fireEvent.click(screen.getByRole('button', { name: /⬡ Hình vẽ/i }));
    expect(
      await screen.findByRole('button', { name: /∂ Đồ thị tính toán/i }),
    ).toBeDefined();
    fireEvent.click(
      screen.getByRole('button', { name: /▦ Lưới Tensor & Broadcast/i }),
    );
    expect(await screen.findByText(/Broadcast \(A ⊕ B\)/i)).toBeDefined();
  });
});
