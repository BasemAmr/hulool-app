import Button from '@/shared/ui/primitives/Button';
import { useEmployeesList, useUiFlagRegistry, useUpdateUserProfile } from '@/features/employees/api/userQueries';
import type { EmployeeAccount, UiFlagDefinition } from '@/api/types';
import { useToast } from '@/shared/hooks/useToast';

// «تعديلات الواجهة»: one row per employee, one switch per entry of the server registry
// (GET /settings/ui-flags), so a new screen difference adds a column without touching this file.
const EmployeeUiFlagsTable = () => {
    const { error: showError } = useToast();
    const { data: employees, isLoading: employeesLoading, error: employeesError } = useEmployeesList();
    const { data: flags, isLoading: flagsLoading, error: flagsError } = useUiFlagRegistry();
    const updateUserProfile = useUpdateUserProfile();

    const handleToggle = async (employee: EmployeeAccount, flag: UiFlagDefinition, enabled: boolean) => {
        try {
            // Partial update: only this key changes, the employee's other switches keep their value
            await updateUserProfile.mutateAsync({
                userId: employee.id,
                ui_flags: { [flag.key]: enabled },
            });
        } catch (err: any) {
            const errorMessage = err.response?.data?.message || 'فشل تحديث تعديلات الواجهة';
            showError(errorMessage);
        }
    };

    return (
        <div className="space-y-4">
            <h2 className="text-2xl font-bold text-foreground">تعديلات الواجهة</h2>
            <p className="text-sm text-foreground/60">
                تشغيل أو إيقاف أجزاء من واجهة كل موظف. يظهر التغيير للموظف خلال دقائق أو عند فتح الصفحة التالية.
            </p>

            {employeesLoading || flagsLoading ? (
                <div className="animate-pulse space-y-4">
                    <div className="h-8 bg-background rounded w-1/3"></div>
                    <div className="h-32 bg-background rounded"></div>
                </div>
            ) : employeesError || flagsError || !employees || !flags ? (
                <div className="p-6 bg-status-danger-bg border border-status-danger-border rounded-lg">
                    <p className="text-status-danger-text font-semibold mb-2">فشل في تحميل تعديلات الواجهة</p>
                    <Button variant="outline-danger" onClick={() => window.location.reload()}>
                        إعادة المحاولة
                    </Button>
                </div>
            ) : employees.length === 0 ? (
                <div className="p-6 text-center bg-background rounded-lg border border-dashed border-border">
                    <p className="text-foreground/60">لا يوجد موظفين.</p>
                </div>
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full border-collapse">
                        <thead className="bg-background">
                            <tr>
                                <th className="px-4 py-3 text-right text-sm font-semibold text-foreground border-b border-border">
                                    الاسم
                                </th>
                                {flags.map((flag) => (
                                    <th key={flag.key} className="px-4 py-3 text-center text-sm font-semibold text-foreground border-b border-border">
                                        {flag.label}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {employees.map((employee) => (
                                <tr key={employee.id} className="hover:bg-background transition-colors">
                                    <td className="px-4 py-3 text-sm border-b border-border">{employee.display_name}</td>
                                    {flags.map((flag) => {
                                        const enabled = employee.ui_flags?.[flag.key] ?? flag.default;
                                        return (
                                            <td key={flag.key} className="px-4 py-3 text-sm border-b border-border text-center">
                                                {/* dir=ltr: the knob moves right when on, whatever the page direction */}
                                                <button
                                                    type="button"
                                                    role="switch"
                                                    dir="ltr"
                                                    aria-checked={enabled}
                                                    aria-label={`${flag.label} - ${employee.display_name}`}
                                                    onClick={() => handleToggle(employee, flag, !enabled)}
                                                    disabled={updateUserProfile.isPending}
                                                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors disabled:opacity-50 ${
                                                        enabled ? 'bg-primary' : 'bg-foreground/20'
                                                    }`}
                                                >
                                                    <span
                                                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                                                            enabled ? 'translate-x-6' : 'translate-x-1'
                                                        }`}
                                                    />
                                                </button>
                                            </td>
                                        );
                                    })}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

export default EmployeeUiFlagsTable;
