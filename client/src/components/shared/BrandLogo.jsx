import { Link } from 'react-router-dom';

const LOGO_SRC = {
  /** Green wordmark for light / white headers */
  green: '/mentorick-logo-green.png',
  /** Default (gold) wordmark — better on dark surfaces like the footer */
  default: '/mentorick-logo.png',
};

const BrandLogo = ({
  to = '/',
  className = 'h-10 w-auto object-contain',
  linkClassName = 'inline-flex items-center shrink-0',
  asLink = true,
  variant = 'green',
}) => {
  const image = (
    <img
      src={LOGO_SRC[variant] || LOGO_SRC.green}
      alt="Mentorick"
      className={className}
    />
  );

  if (!asLink) {
    return image;
  }

  return (
    <Link to={to} className={linkClassName} aria-label="Mentorick home">
      {image}
    </Link>
  );
};

export default BrandLogo;
