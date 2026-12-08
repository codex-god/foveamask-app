import { ArrowRight } from 'lucide-react';

interface MenuAnimationProps {
  menuItems: { label: string; href: string }[];
}

export default function MenuAnimation({ menuItems }: MenuAnimationProps) {
  return <ul className="reader-menu">
    {menuItems.map(item => <li key={item.href} className="group/menu">
      <a href={item.href} className="reader-menu-link">
        {item.label}
        <ArrowRight size={16} aria-hidden="true" className="motion-safe:transition-transform motion-safe:group-hover/menu:translate-x-0.5" />
      </a>
    </li>)}
  </ul>;
}
