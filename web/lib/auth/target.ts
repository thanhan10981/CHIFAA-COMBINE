const targets=['/app','/portal','/ban-hang'] as const;
export type AuthTarget=typeof targets[number];
export function authTarget(value:unknown):AuthTarget{return targets.find(target=>target===value)??'/app';}
