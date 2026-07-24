import styles from './App.module.scss';
import { FafsaApplication } from './components/fafsa-application';

export const App: React.FunctionComponent = () => {
  return (
    <main className={styles.page}>
      <h1>FAFSA Application Form</h1>
      <FafsaApplication />
    </main>
  );
};

export default App;
