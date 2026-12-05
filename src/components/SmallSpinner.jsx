// ספינר קטן לטעינה בתוך כרטיס או חלון (לטעינת דף שלם - LoadingSpinner)
export default function SmallSpinner() {
  return (
    <div className="flex justify-center p-8">
      <div className="w-10 h-10 border-4 border-slate-200 dark:border-slate-800 border-t-brand-500 rounded-full animate-spin"></div>
    </div>
  );
}
