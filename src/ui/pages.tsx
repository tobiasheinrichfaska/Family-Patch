// Page registry: page id (see src/nav/tree.ts) -> screen. A new page is a new row here plus
// removing `planned` in the tree; an unknown page gives undefined, so the wheel shows its placeholder.
import type { ReactNode } from 'react';
import { GoShoppingPage } from './pages/GoShoppingPage.tsx';
import { HouseholdsPage } from './pages/HouseholdsPage.tsx';
import { MealPlanPage } from './pages/MealPlanPage.tsx';
import { MealSignupPage } from './pages/MealSignupPage.tsx';
import { MyDataPage } from './pages/MyDataPage.tsx';
import { PersonsPage } from './pages/PersonsPage.tsx';
import { RelationsPage } from './pages/RelationsPage.tsx';
import { ShoppingArchivePage } from './pages/ShoppingArchivePage.tsx';
import { ShoppingListPage } from './pages/ShoppingListPage.tsx';
import { WhoEatsPage } from './pages/WhoEatsPage.tsx';
import { AllTasksPage, MyTasksPage, ToReviewPage } from './pages/TasksPages.tsx';
import { WhereaboutsPage } from './pages/WhereaboutsPage.tsx';

export const PAGE_COMPONENTS: Record<string, () => ReactNode> = {
  whereabouts: () => <WhereaboutsPage />,
  myTasks: () => <MyTasksPage />,
  allTasks: () => <AllTasksPage />,
  toReview: () => <ToReviewPage />,
  goShopping: () => <GoShoppingPage />,
  list: () => <ShoppingListPage />,
  archive: () => <ShoppingArchivePage />,
  whoEats: () => <WhoEatsPage />,
  mealPlan: () => <MealPlanPage />,
  mealSignup: () => <MealSignupPage />,
  persons: () => <PersonsPage />,
  households: () => <HouseholdsPage />,
  relations: () => <RelationsPage />,
  myData: () => <MyDataPage />,
};

export function pageFor(page: string): ReactNode | undefined {
  return PAGE_COMPONENTS[page]?.();
}
