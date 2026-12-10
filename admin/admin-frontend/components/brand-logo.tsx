import Image from "next/image";
import logo from "../public/pickus-logo.png";

export function BrandLogo() {
  return (
    <Image className="brand-logo" src={logo} alt="Pickus" sizes="144px" />
  );
}
