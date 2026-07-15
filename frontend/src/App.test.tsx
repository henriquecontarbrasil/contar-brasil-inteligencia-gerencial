import{render,screen}from'@testing-library/react';import{describe,expect,it,vi}from'vitest';import App from'./App';
vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,json:async()=>[]})));
describe('App',()=>{it('renders the audit-first import experience',()=>{render(<App/>);expect(screen.getByText('Central de balancetes')).toBeInTheDocument();expect(screen.getByText(/consolidação bloqueada/i)).toBeInTheDocument()})});
