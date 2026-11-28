import { createContext, useContext, type ComponentProps, type RefObject } from "react";
import { Html } from "@react-three/drei";

export const SceneLabelPortal = createContext<RefObject<HTMLDivElement | null> | undefined>(undefined);

export function SceneHtml(props: ComponentProps<typeof Html>) {
  const portal = useContext(SceneLabelPortal);
  const target = portal?.current;
  return <Html {...props} {...(target ? { portal: { current: target } } : {})} zIndexRange={[10, 0]} />;
}